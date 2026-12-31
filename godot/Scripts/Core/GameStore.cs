using System;
using System.Collections.Generic;
using System.Linq;
using System.Text.Json;
using CraftBase.Data;
using Godot;

namespace CraftBase.Core;

public sealed class InventoryItem
{
    public string Id { get; set; } = "";
    public string Slot { get; set; } = "weapon";
    public int Tier { get; set; }
}

public sealed class StageCheckpoint
{
    public float Elapsed { get; set; }
    public bool MiniBoss1Defeated { get; set; }
    public bool MiniBoss2Defeated { get; set; }
    public int Level { get; set; } = 1;
    public float Xp { get; set; }
    public float XpNeed { get; set; } = 18f;
    public Dictionary<string, int> Perks { get; set; } = new();
    public int BonusMaxHp { get; set; }
}

public sealed class SaveData
{
    public int Version { get; set; } = 2;
    public double Emeralds { get; set; } = 60;
    public double Ore { get; set; } = 12;
    public int Tickets { get; set; } = 3;
    public Dictionary<string, int> FreeCases { get; set; } = new()
    {
        ["wood"] = 1, ["iron"] = 0, ["diamond"] = 0, ["mythic"] = 0,
    };
    public string SelectedStageId { get; set; } = "meadow";
    public string Difficulty { get; set; } = "normal";
    public List<string> ClearedStages { get; set; } = new();
    public Dictionary<string, StageCheckpoint> StageProgress { get; set; } = new();
    public Dictionary<string, int> Buildings { get; set; } = new()
    {
        ["keep"] = 1, ["farm"] = 1, ["mine"] = 1, ["smithy"] = 1, ["enchant"] = 0,
    };
    public Dictionary<string, int> HeroUpgrades { get; set; } = new()
    {
        ["atk"] = 0, ["hp"] = 0, ["spd"] = 0, ["crit"] = 0, ["magnet"] = 0,
    };
    public Dictionary<string, string?> Equipped { get; set; } = new()
    {
        ["weapon"] = "item_starter_sword", ["armor"] = null, ["helmet"] = null, ["amulet"] = null,
    };
    public List<InventoryItem> Inventory { get; set; } = new()
    {
        new InventoryItem { Id = "item_starter_sword", Slot = "weapon", Tier = 0 },
    };
    public List<string> UnlockedPets { get; set; } = new();
    public Dictionary<string, int> PetLevels { get; set; } = new();
    public string? ActivePetId { get; set; }
    public Dictionary<string, int> Stats { get; set; } = new()
    {
        ["kills"] = 0, ["miniBosses"] = 0, ["casesOpened"] = 0, ["buildingsUpgraded"] = 0,
        ["maxCombo"] = 0, ["dashesUsed"] = 0, ["minigamesPlayed"] = 0, ["stagesCleared"] = 0,
    };
    public int QuestIndex { get; set; }
    public int NextItemSeq { get; set; } = 1;
    public double StoredEmeralds { get; set; }
    public double StoredOre { get; set; }
    public long LastSavedUnix { get; set; } = DateTimeOffset.UtcNow.ToUnixTimeSeconds();
    public bool Muted { get; set; }
    public long FreeMineReadyUnix { get; set; }
    public bool DevButtonHidden { get; set; }
}

public sealed record HeroStats(
    int Dmg,
    int MaxHp,
    float AtkSpeed,
    int Crit,
    float CritMult,
    float Magnet,
    int Armor,
    float MoveSpeed,
    float XpBonus,
    float OreBonus,
    int Lifesteal,
    float EmeraldMult);

public sealed record OfflineReport(double ElapsedSec, long Emeralds, long Ore);

public sealed record CaseOpenResult(InventoryItem Item, bool AutoEquipped, int BonusOre, int BonusTicket, CaseDef CaseDef);

public sealed record QuestState(
    int Index,
    QuestTemplate Template,
    string Label,
    int Target,
    int Current,
    bool Ready,
    int RewardEm,
    int RewardOre,
    int RewardTicket,
    string? RewardCase);

public sealed record BattleResult(
    string StageId,
    bool Victory,
    bool Retreated,
    int Emeralds,
    int Ore,
    Dictionary<string, int> DroppedCases,
    int CasesCount,
    int Tickets,
    int Kills,
    float Time,
    StageCheckpoint? Checkpoint,
    StageDef? NextStage);

public sealed class GameStore
{
    private const string SavePath = "user://craftbase_save.json";
    private readonly Random _rng = new();

    public SaveData State { get; private set; }
    public OfflineReport? OfflineReport { get; set; }
    public event Action? Changed;

    public GameStore()
    {
        State = Load();
        ComputeOfflineEarnings();
    }

    private SaveData Load()
    {
        try
        {
            if (!FileAccess.FileExists(SavePath)) return new SaveData();
            using var file = FileAccess.Open(SavePath, FileAccess.ModeFlags.Read);
            string json = file.GetAsText();
            var loaded = JsonSerializer.Deserialize<SaveData>(json);
            if (loaded == null) return new SaveData();
            if (loaded.Inventory == null || loaded.Inventory.Count == 0)
            {
                loaded.Inventory = new List<InventoryItem> { new() { Id = "item_starter_sword", Slot = "weapon", Tier = 0 } };
            }
            if (!GameConfig.Stages.Any(s => s.Id == loaded.SelectedStageId))
                loaded.SelectedStageId = GameConfig.Stages[0].Id;
            return loaded;
        }
        catch
        {
            return new SaveData();
        }
    }

    public void Save()
    {
        State.LastSavedUnix = DateTimeOffset.UtcNow.ToUnixTimeSeconds();
        try
        {
            string json = JsonSerializer.Serialize(State);
            using var file = FileAccess.Open(SavePath, FileAccess.ModeFlags.Write);
            file.StoreString(json);
        }
        catch
        {
            // Ignore write errors
        }
    }

    public void Emit()
    {
        Save();
        Changed?.Invoke();
    }

    public void Reset()
    {
        State = new SaveData();
        OfflineReport = null;
        Emit();
    }

    public (double EmPerSec, double OrePerSec, double CapEm, double CapOre) GetPassiveRates()
    {
        int keep = State.Buildings.GetValueOrDefault("keep", 1);
        int farm = State.Buildings.GetValueOrDefault("farm", 1);
        int mine = State.Buildings.GetValueOrDefault("mine", 1);
        double keepMult = 1.0 + (keep - 1) * 0.28;
        double emPerSec = farm * 0.22 * keepMult;
        double orePerSec = mine * 0.08 * keepMult;
        double capSec = 3600.0 * (2.0 + keep * 0.35);
        return (emPerSec, orePerSec, Math.Max(120, Math.Floor(emPerSec * capSec)), Math.Max(40, Math.Floor(orePerSec * capSec)));
    }

    private void ComputeOfflineEarnings()
    {
        long now = DateTimeOffset.UtcNow.ToUnixTimeSeconds();
        double elapsed = Math.Clamp(now - State.LastSavedUnix, 0, 3 * 3600);
        if (elapsed < 25) return;
        var (emPerSec, orePerSec, capEm, capOre) = GetPassiveRates();
        long gainEm = (long)Math.Floor(Math.Min(capEm - State.StoredEmeralds, emPerSec * elapsed));
        long gainOre = (long)Math.Floor(Math.Min(capOre - State.StoredOre, orePerSec * elapsed));
        if (gainEm >= 10 || gainOre >= 3)
        {
            State.StoredEmeralds = Math.Min(capEm, State.StoredEmeralds + Math.Max(0, gainEm));
            State.StoredOre = Math.Min(capOre, State.StoredOre + Math.Max(0, gainOre));
            OfflineReport = new OfflineReport(elapsed, Math.Max(0, gainEm), Math.Max(0, gainOre));
        }
    }

    public void TickPassive(double dtSec)
    {
        var (emPerSec, orePerSec, capEm, capOre) = GetPassiveRates();
        State.StoredEmeralds = Math.Min(capEm, State.StoredEmeralds + emPerSec * dtSec);
        State.StoredOre = Math.Min(capOre, State.StoredOre + orePerSec * dtSec);
    }

    public (long Emeralds, long Ore) CollectStored()
    {
        long em = (long)Math.Floor(State.StoredEmeralds);
        long ore = (long)Math.Floor(State.StoredOre);
        if (em <= 0 && ore <= 0) return (0, 0);
        State.Emeralds += em;
        State.Ore += ore;
        State.StoredEmeralds -= em;
        State.StoredOre -= ore;
        Emit();
        return (em, ore);
    }

    public (int Emeralds, int Ore)? GetBuildingCost(string id)
    {
        var def = GameConfig.Buildings.FirstOrDefault(b => b.Id == id);
        if (def == null) return null;
        int lv = State.Buildings.GetValueOrDefault(id, 0);
        if (lv >= def.MaxLv) return null;
        double scale = Math.Pow(def.Mult, id == "keep" ? Math.Max(0, lv - 1) : lv);
        return ((int)Math.Floor(def.BaseEmerald * scale), (int)Math.Floor(def.BaseOre * scale));
    }

    public bool UpgradeBuilding(string id)
    {
        var cost = GetBuildingCost(id);
        if (cost == null || State.Emeralds < cost.Value.Emeralds || State.Ore < cost.Value.Ore) return false;
        State.Emeralds -= cost.Value.Emeralds;
        State.Ore -= cost.Value.Ore;
        State.Buildings[id] = State.Buildings.GetValueOrDefault(id, 0) + 1;
        State.Stats["buildingsUpgraded"] = State.Stats.GetValueOrDefault("buildingsUpgraded", 0) + 1;
        if (id == "keep")
        {
            State.Tickets += 1;
            State.FreeCases["wood"] = State.FreeCases.GetValueOrDefault("wood", 0) + 1;
        }
        Emit();
        return true;
    }

    public (int Emeralds, int Ore) GetHeroUpgradeCost(string id)
    {
        var def = GameConfig.HeroUpgrades.First(u => u.Id == id);
        int lv = State.HeroUpgrades.GetValueOrDefault(id, 0);
        double scale = Math.Pow(def.Mult, lv);
        return ((int)Math.Floor(def.BaseEmerald * scale), (int)Math.Floor(def.BaseOre * scale));
    }

    public bool BuyHeroUpgrade(string id)
    {
        var cost = GetHeroUpgradeCost(id);
        if (State.Emeralds < cost.Emeralds || State.Ore < cost.Ore) return false;
        State.Emeralds -= cost.Emeralds;
        State.Ore -= cost.Ore;
        State.HeroUpgrades[id] = State.HeroUpgrades.GetValueOrDefault(id, 0) + 1;
        Emit();
        return true;
    }

    public InventoryItem? GetItemById(string? id)
    {
        if (string.IsNullOrEmpty(id)) return null;
        return State.Inventory.FirstOrDefault(i => i.Id == id);
    }

    public int GetItemStatValue(InventoryItem? item)
    {
        if (item == null) return 0;
        var slot = GameConfig.Slots[item.Slot];
        var rar = GameConfig.Rarities[Math.Clamp(item.Tier, 0, GameConfig.Rarities.Length - 1)];
        return (int)MathF.Round(slot.BaseVal * rar.Mult);
    }

    public int GetEquippedTier(string slot)
    {
        var item = GetItemById(State.Equipped.GetValueOrDefault(slot));
        return item?.Tier ?? -1;
    }

    public HeroStats GetHeroStats()
    {
        int enchantLv = State.Buildings.GetValueOrDefault("enchant", 0);
        float enchantMult = 1f + enchantLv * 0.1f;

        int weaponDmg = 0, armorHp = 0, helmetArm = 0, amuletCrit = 0;
        int lifesteal = 0, emeraldBonusPct = 0, atkSpdPct = 0, critDmgPct = 0;

        foreach (string slot in GameConfig.SlotOrder)
        {
            var item = GetItemById(State.Equipped.GetValueOrDefault(slot));
            if (item == null) continue;
            int val = GetItemStatValue(item);
            if (slot == "weapon") weaponDmg = val;
            if (slot == "armor") armorHp = val;
            if (slot == "helmet") helmetArm = val;
            if (slot == "amulet") amuletCrit = val;
            var passive = GameConfig.GetPassiveBonus(slot, item.Tier);
            if (passive != null)
            {
                if (passive.Key == "lifesteal") lifesteal += passive.Val;
                if (passive.Key == "emeraldBonus") emeraldBonusPct += passive.Val;
                if (passive.Key == "atkSpdPct") atkSpdPct += passive.Val;
                if (passive.Key == "critDmg") critDmgPct += passive.Val;
            }
        }

        int dmg = (int)MathF.Round((15 + State.HeroUpgrades.GetValueOrDefault("atk") * 5 + weaponDmg) * enchantMult);
        int maxHp = (int)MathF.Round((120 + State.HeroUpgrades.GetValueOrDefault("hp") * 28 + armorHp) * enchantMult);
        float atkSpeed = 1.42f * (1f + State.HeroUpgrades.GetValueOrDefault("spd") * 0.08f + atkSpdPct / 100f);
        int crit = Math.Min(80, 10 + State.HeroUpgrades.GetValueOrDefault("crit") * 3 + amuletCrit);
        float critMult = 1.9f + critDmgPct / 100f;
        float magnet = 86f + State.HeroUpgrades.GetValueOrDefault("magnet") * 20f;
        float xpBonus = 1f + enchantLv * 0.12f;
        float oreBonus = 1f + Math.Max(0, State.Buildings.GetValueOrDefault("mine", 1) - 1) * 0.08f;
        float emeraldMult = 1f + emeraldBonusPct / 100f;

        return new HeroStats(dmg, maxHp, atkSpeed, crit, critMult, magnet, helmetArm, 185f, xpBonus, oreBonus, lifesteal, emeraldMult);
    }

    public int GetTotalFreeCases() => State.FreeCases.Values.Sum();

    public bool IsCaseUnlocked(CaseDef caseDef)
    {
        if (State.Buildings.GetValueOrDefault("keep", 1) < caseDef.UnlockBaseLv) return false;
        if (!string.IsNullOrEmpty(caseDef.RequireStageCleared) && !State.ClearedStages.Contains(caseDef.RequireStageCleared))
            return false;
        return true;
    }

    public float[] GetEffectiveCaseWeights(CaseDef caseDef)
    {
        float boost = Math.Max(0, State.Buildings.GetValueOrDefault("smithy", 1) - 1) * 2f;
        var w = (float[])caseDef.Weights.Clone();
        if (boost > 0f)
        {
            int topIdx = 0;
            int lowIdx = -1;
            for (int i = 0; i < w.Length; i++)
            {
                if (w[i] > 0f)
                {
                    if (lowIdx < 0) lowIdx = i;
                    topIdx = i;
                }
            }
            if (lowIdx >= 0 && topIdx > lowIdx)
            {
                float shift = Math.Min(w[lowIdx] * 0.35f, boost);
                w[lowIdx] -= shift;
                w[topIdx] += shift;
            }
        }
        return w;
    }

    public int RollRarityFromCase(CaseDef caseDef)
    {
        var w = GetEffectiveCaseWeights(caseDef);
        float total = w.Sum();
        float r = (float)(_rng.NextDouble() * (total <= 0 ? 1f : total));
        for (int i = 0; i < w.Length; i++)
        {
            r -= w[i];
            if (r <= 0f) return i;
        }
        for (int i = 0; i < w.Length; i++) if (w[i] > 0f) return i;
        return 0;
    }

    public CaseOpenResult? OpenCase(string caseId, bool useFree)
    {
        var def = GameConfig.Cases.FirstOrDefault(c => c.Id == caseId);
        if (def == null) return null;
        if (useFree)
        {
            if (State.FreeCases.GetValueOrDefault(caseId, 0) <= 0) return null;
            State.FreeCases[caseId] -= 1;
        }
        else
        {
            if (!IsCaseUnlocked(def) || State.Emeralds < def.Price) return null;
            State.Emeralds -= def.Price;
        }

        int tier = RollRarityFromCase(def);
        string slot = GameConfig.SlotOrder[_rng.Next(GameConfig.SlotOrder.Length)];
        var item = new InventoryItem { Id = $"item_{DateTimeOffset.UtcNow.ToUnixTimeMilliseconds()}_{State.NextItemSeq++}", Slot = slot, Tier = tier };
        State.Inventory.Add(item);

        var cur = GetItemById(State.Equipped.GetValueOrDefault(slot));
        bool autoEq = false;
        if (cur == null || item.Tier > cur.Tier)
        {
            State.Equipped[slot] = item.Id;
            autoEq = true;
        }

        int bonusOre = _rng.Next(def.MinOre, def.MaxOre + 1);
        State.Ore += bonusOre;
        double ticketChance = caseId == "mythic" ? 0.55 : caseId == "diamond" ? 0.35 : 0.16;
        int bonusTicket = _rng.NextDouble() < ticketChance ? 1 : 0;
        State.Tickets += bonusTicket;
        State.Stats["casesOpened"] = State.Stats.GetValueOrDefault("casesOpened", 0) + 1;
        Emit();
        return new CaseOpenResult(item, autoEq, bonusOre, bonusTicket, def);
    }

    public bool EquipItem(string itemId)
    {
        var item = GetItemById(itemId);
        if (item == null) return false;
        State.Equipped[item.Slot] = item.Id;
        Emit();
        return true;
    }

    public int MergeAll()
    {
        int merges = 0;
        bool changed = true;
        while (changed)
        {
            changed = false;
            foreach (string slot in GameConfig.SlotOrder)
            {
                for (int tier = 0; tier < GameConfig.Rarities.Length - 1; tier++)
                {
                    var matches = State.Inventory.Where(i => i.Slot == slot && i.Tier == tier).Take(3).ToList();
                    if (matches.Count >= 3)
                    {
                        var removeIds = matches.Select(m => m.Id).ToHashSet();
                        State.Inventory.RemoveAll(i => removeIds.Contains(i.Id));
                        var upgraded = new InventoryItem { Id = $"item_{DateTimeOffset.UtcNow.ToUnixTimeMilliseconds()}_{State.NextItemSeq++}", Slot = slot, Tier = tier + 1 };
                        State.Inventory.Add(upgraded);
                        string? eq = State.Equipped.GetValueOrDefault(slot);
                        if (string.IsNullOrEmpty(eq) || removeIds.Contains(eq))
                            State.Equipped[slot] = upgraded.Id;
                        merges++;
                        changed = true;
                        break;
                    }
                }
                if (changed) break;
            }
        }
        if (merges > 0) Emit();
        return merges;
    }

    public bool IsStageUnlocked(string stageId)
    {
        int idx = Array.FindIndex(GameConfig.Stages, s => s.Id == stageId);
        if (idx <= 0) return true;
        var st = GameConfig.Stages[idx];
        var prev = GameConfig.Stages[idx - 1];
        return State.Buildings.GetValueOrDefault("keep", 1) >= st.UnlockBaseLv || State.ClearedStages.Contains(prev.Id);
    }

    public bool SelectStage(string stageId)
    {
        if (!IsStageUnlocked(stageId)) return false;
        State.SelectedStageId = stageId;
        Emit();
        return true;
    }

    public StageDef GetSelectedStage() => GameConfig.Stages.FirstOrDefault(s => s.Id == State.SelectedStageId) ?? GameConfig.Stages[0];

    public StageDef? GetNextStage(string stageId)
    {
        int idx = Array.FindIndex(GameConfig.Stages, s => s.Id == stageId);
        if (idx < 0 || idx >= GameConfig.Stages.Length - 1) return null;
        return GameConfig.Stages[idx + 1];
    }

    public StageCheckpoint? GetStageProgress(string stageId) => State.StageProgress.GetValueOrDefault(stageId);

    public void ResetStageProgress(string stageId)
    {
        if (State.StageProgress.Remove(stageId)) Emit();
    }

    public void ApplyBattleRewards(BattleResult res)
    {
        State.Emeralds += res.Emeralds;
        State.Ore += res.Ore;
        State.Tickets += res.Tickets;
        foreach (var (cid, cnt) in res.DroppedCases)
        {
            if (cnt > 0) State.FreeCases[cid] = State.FreeCases.GetValueOrDefault(cid, 0) + cnt;
        }
        if (res.Victory)
        {
            if (!State.ClearedStages.Contains(res.StageId)) State.ClearedStages.Add(res.StageId);
            State.StageProgress.Remove(res.StageId);
            var next = GetNextStage(res.StageId);
            if (next != null) State.SelectedStageId = next.Id;
        }
        else if (res.Checkpoint != null && res.Checkpoint.Elapsed >= 5f)
        {
            State.StageProgress[res.StageId] = res.Checkpoint;
        }
        Emit();
    }

    public void AddBattleStats(int kills, int miniBosses, int maxCombo, int dashes, bool victory)
    {
        State.Stats["kills"] = State.Stats.GetValueOrDefault("kills") + kills;
        State.Stats["miniBosses"] = State.Stats.GetValueOrDefault("miniBosses") + miniBosses;
        State.Stats["dashesUsed"] = State.Stats.GetValueOrDefault("dashesUsed") + dashes;
        State.Stats["maxCombo"] = Math.Max(State.Stats.GetValueOrDefault("maxCombo"), maxCombo);
        if (victory) State.Stats["stagesCleared"] = State.Stats.GetValueOrDefault("stagesCleared") + 1;
        Save();
    }

    public string? SpendTicketOrFreeMine(string minigameId)
    {
        if (State.Tickets > 0)
        {
            State.Tickets -= 1;
            Emit();
            return "ticket";
        }
        long now = DateTimeOffset.UtcNow.ToUnixTimeSeconds();
        if (minigameId == "mine" && now >= State.FreeMineReadyUnix)
        {
            State.FreeMineReadyUnix = now + 30;
            Emit();
            return "free";
        }
        return null;
    }

    public void GrantMiniGameRewards(int emeralds, int ore, int cases = 0)
    {
        State.Emeralds += emeralds;
        State.Ore += ore;
        if (cases > 0) State.FreeCases["wood"] = State.FreeCases.GetValueOrDefault("wood", 0) + cases;
        State.Stats["minigamesPlayed"] = State.Stats.GetValueOrDefault("minigamesPlayed") + 1;
        Emit();
    }

    public void SetDifficulty(string diff)
    {
        if (diff != "normal" && diff != "heroic") return;
        State.Difficulty = diff;
        Emit();
    }

    public bool SpendEmeralds(int amount)
    {
        if (State.Emeralds < amount) return false;
        State.Emeralds -= amount;
        Emit();
        return true;
    }

    public bool BuyPet(string petId)
    {
        var def = GameConfig.Pets.FirstOrDefault(p => p.Id == petId);
        if (def == null || State.UnlockedPets.Contains(petId)) return false;
        if (State.Buildings.GetValueOrDefault("keep", 1) < def.UnlockBaseLv || State.Emeralds < def.UnlockCost) return false;
        State.Emeralds -= def.UnlockCost;
        State.UnlockedPets.Add(petId);
        State.PetLevels[petId] = 1;
        State.ActivePetId ??= petId;
        Emit();
        return true;
    }

    public (int Emeralds, int Ore)? GetPetUpgradeCost(string petId)
    {
        var def = GameConfig.Pets.FirstOrDefault(p => p.Id == petId);
        int lv = State.PetLevels.GetValueOrDefault(petId, 1);
        if (def == null || lv >= 10) return null;
        double scale = Math.Pow(def.UpMult, lv - 1);
        return ((int)Math.Floor(def.UpBaseEm * scale), (int)Math.Floor(def.UpBaseOre * scale));
    }

    public bool UpgradePet(string petId)
    {
        if (!State.UnlockedPets.Contains(petId)) return false;
        var cost = GetPetUpgradeCost(petId);
        if (cost == null || State.Emeralds < cost.Value.Emeralds || State.Ore < cost.Value.Ore) return false;
        State.Emeralds -= cost.Value.Emeralds;
        State.Ore -= cost.Value.Ore;
        State.PetLevels[petId] = State.PetLevels.GetValueOrDefault(petId, 1) + 1;
        Emit();
        return true;
    }

    public bool EquipPet(string petId)
    {
        if (!State.UnlockedPets.Contains(petId)) return false;
        State.ActivePetId = petId;
        Emit();
        return true;
    }

    public QuestState GetCurrentQuest()
    {
        int idx = State.QuestIndex;
        var tpl = GameConfig.QuestTemplates[idx % GameConfig.QuestTemplates.Length];
        int cycle = idx / GameConfig.QuestTemplates.Length;
        int target = tpl.BaseTarget + cycle * tpl.Step;
        int cur = State.Stats.GetValueOrDefault(tpl.Stat);
        double mult = 1.0 + cycle * 0.65;
        return new QuestState(
            idx, tpl, $"{tpl.Label}: {target}", target, Math.Min(target, cur), cur >= target,
            (int)Math.Round(tpl.Em * mult), (int)Math.Round(tpl.Ore * mult), tpl.Ticket, tpl.CaseId);
    }

    public QuestState? ClaimCurrentQuest()
    {
        var q = GetCurrentQuest();
        if (!q.Ready) return null;
        State.Emeralds += q.RewardEm;
        State.Ore += q.RewardOre;
        State.Tickets += q.RewardTicket;
        if (!string.IsNullOrEmpty(q.RewardCase))
            State.FreeCases[q.RewardCase] = State.FreeCases.GetValueOrDefault(q.RewardCase, 0) + 1;
        State.QuestIndex += 1;
        Emit();
        return q;
    }

    public bool ToggleMute()
    {
        State.Muted = !State.Muted;
        Emit();
        return State.Muted;
    }

    // ===== DEV MODE =====
    public void SetDevButtonHidden(bool hidden)
    {
        State.DevButtonHidden = hidden;
        Emit();
    }

    public void DevAddResources(int em = 1000, int ore = 500, int tickets = 10)
    {
        State.Emeralds += em;
        State.Ore += ore;
        State.Tickets += tickets;
        Emit();
    }

    public void DevAddAllCases(int count = 2)
    {
        foreach (var c in GameConfig.Cases)
            State.FreeCases[c.Id] = State.FreeCases.GetValueOrDefault(c.Id, 0) + count;
        Emit();
    }

    public void DevUpgradeKeep(bool toMax)
    {
        if (toMax)
        {
            State.Buildings["keep"] = 10;
            State.Buildings["farm"] = Math.Max(State.Buildings.GetValueOrDefault("farm"), 8);
            State.Buildings["mine"] = Math.Max(State.Buildings.GetValueOrDefault("mine"), 8);
            State.Buildings["smithy"] = Math.Max(State.Buildings.GetValueOrDefault("smithy"), 8);
            State.Buildings["enchant"] = Math.Max(State.Buildings.GetValueOrDefault("enchant"), 6);
        }
        else
        {
            State.Buildings["keep"] = Math.Min(10, State.Buildings.GetValueOrDefault("keep", 1) + 1);
        }
        Emit();
    }

    public void DevUnlockAllStages()
    {
        if (State.Buildings.GetValueOrDefault("keep", 1) < 4) State.Buildings["keep"] = 4;
        foreach (string id in new[] { "meadow", "birch", "frost" })
            if (!State.ClearedStages.Contains(id)) State.ClearedStages.Add(id);
        Emit();
    }

    public void DevUnlockAllPets()
    {
        foreach (var p in GameConfig.Pets)
        {
            if (!State.UnlockedPets.Contains(p.Id)) State.UnlockedPets.Add(p.Id);
            State.PetLevels[p.Id] = Math.Max(State.PetLevels.GetValueOrDefault(p.Id, 1), 3);
        }
        State.ActivePetId ??= GameConfig.Pets[0].Id;
        Emit();
    }

    public void DevGrantMythicSet()
    {
        foreach (string slot in GameConfig.SlotOrder)
        {
            var item = new InventoryItem { Id = $"dev_{slot}_{DateTimeOffset.UtcNow.ToUnixTimeMilliseconds()}_{State.NextItemSeq++}", Slot = slot, Tier = 5 };
            State.Inventory.Add(item);
            State.Equipped[slot] = item.Id;
        }
        Emit();
    }

    public void DevCompleteQuest()
    {
        var q = GetCurrentQuest();
        State.Stats[q.Template.Stat] = Math.Max(State.Stats.GetValueOrDefault(q.Template.Stat), q.Target);
        Emit();
    }

    public void DevSimulateOffline(double seconds = 3600)
    {
        TickPassive(seconds);
        Emit();
    }
}
