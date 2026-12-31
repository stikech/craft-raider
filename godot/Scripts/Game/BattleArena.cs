using System;
using System.Collections.Generic;
using System.Linq;
using CraftBase.Core;
using CraftBase.Data;
using Godot;

namespace CraftBase.Game;

public sealed class BattleHudSnapshot
{
    public float Elapsed;
    public float Duration;
    public float Hp;
    public float MaxHp;
    public float Xp;
    public float XpNeed;
    public int Level;
    public int Emeralds;
    public int Ore;
    public int CasesCount;
    public string? BossName;
    public float BossHpPct;
    public int Combo;
    public float Fury;
    public bool FuryActive;
    public float DashCd;
    public float DashMaxCd;
    public string Milestone = "БОСС";
}

public sealed record PerkChoice(
    string Id,
    string Name,
    string Icon,
    string Desc,
    int CurLv,
    int NextLv,
    bool IsEvo,
    bool IsNewTier);

public sealed partial class BattleArena : Control
{
    private const float ArenaHalf = 800f;
    private readonly Random _rng = new();

    private GameStore _store = null!;
    private RetroAudio _audio = null!;
    private StageDef _stage = null!;
    private DifficultyDef _diff = null!;
    private HeroStats _stats = null!;

    private sealed class Enemy
    {
        public string Type = "slime";
        public string? Name;
        public string? CaseDrop;
        public Vector2 Pos;
        public float Hp, MaxHp, Speed, Size, KbResist = 1f;
        public int Dmg, Xp, Em;
        public bool Ranged, Creeper, Witch;
        public float ShootCd, AimTimer = -1f, AimAng, Fuse = -1f, TpCd, FlaskCd, TrailCd = 0.8f;
        public float HitFlash, StunTimer, FreezeTimer, SlowTimer, BurnTimer, PoisonTimer, DotTickCd, PickCd, Phase;
        public Vector2 Knock;
        public bool Dead, Enraged;
        public string? BossKind; // "mb1", "mb2", "boss"
        public string? EliteAffix; // "fast", "tank", "fire", "frost"
        public Color EliteColor = Colors.White;
        public string? EliteLabel;
        public float SlamCd = 2.8f, BurstCd = 2.5f, ChargeCd = 4.5f;
    }

    private sealed class Drop { public string Kind = "xp"; public string? CaseId; public Vector2 Pos; public int Val; public float Life = 32f; }
    private sealed class Proj { public Vector2 Pos, Vel; public float Ang, DmgMult, Life; public int Pierce; public Color Col; public HashSet<Enemy>? Hits; public bool Big, Homing; public StatusKind Status; }
    private sealed class EProj { public Vector2 Pos, Vel; public int Dmg; public float Life; public Color Col; }
    private sealed class MapEvent { public string Kind = "tnt"; public Vector2 Pos; public float Fuse = -1f, Life = 32f; }
    private sealed class Hazard { public Vector2 Pos; public float Radius, Life, TickCd; public int Dmg; public Color Col; }
    private sealed class FriendlyHazard { public Vector2 Pos; public float Radius, Life, TickCd, DmgMult; public Color Col = new(1f, 0.45f, 0.1f, 0.36f); public StatusKind Status; }
    private sealed class Comet { public Vector2 Pos, Target; public float Timer, MaxTimer, Radius, DmgMult; }
    private sealed class ThrownTnt { public Vector2 Start, Target, Pos; public float Timer, MaxTimer, Radius, DmgMult; }
    private sealed class Ally { public Vector2 Pos; public float Life, MaxLife, AtkCd, DmgMult; public bool Elite; public Color Tint = Colors.White; }
    private sealed class Boomerang { public Vector2 Pos, Dir; public float Speed, Timer, MaxTimer, DmgMult; public bool Returning; public Color Col, Accent; public StatusKind Status; public HashSet<Enemy> Hits = new(); }
    private sealed class Turret { public Vector2 Pos; public float Life, MaxLife, FireCd, Range, DmgMult; public Color Col, Accent; public StatusKind Status; public string SkillId = ""; }
    private sealed class BeamFx { public Vector2 Start, End; public float Life, MaxLife, Width; public Color Col, Accent; }
    private sealed class ChainFx { public List<Vector2> Points = new(); public float Life, MaxLife; public Color Col; }
    private sealed class SlashFx { public Vector2 Pos; public float Ang, Reach, Arc, Life, MaxLife; public Color Col; }
    private sealed class RingFx { public Vector2 Pos; public float Radius, Life, MaxLife; public Color Col; }
    private sealed class Telegraph { public Vector2 Pos; public float Radius, Timer, MaxTimer; public int Dmg; }
    private sealed class ChargeLane { public Enemy Boss = null!; public Vector2 Pos; public float Ang, Len, Timer, MaxTimer; }
    private sealed class LightningFx { public Vector2 Pos; public float Life; public Color Col; }
    private sealed class Particle { public Vector2 Pos, Vel; public float Life, Size; public Color Col; }
    private sealed class Floater { public Vector2 Pos; public string Text = ""; public Color Col; public float Life; }

    private readonly List<Enemy> _enemies = new();
    private readonly List<Drop> _drops = new();
    private readonly List<Proj> _projs = new();
    private readonly List<EProj> _eProjs = new();
    private readonly List<MapEvent> _events = new();
    private readonly List<Hazard> _hazards = new();
    private readonly List<FriendlyHazard> _fHazards = new();
    private readonly List<Comet> _comets = new();
    private readonly List<ThrownTnt> _tnts = new();
    private readonly List<Ally> _allies = new();
    private readonly List<Boomerang> _boomerangs = new();
    private readonly List<Turret> _turrets = new();
    private readonly List<BeamFx> _beams = new();
    private readonly List<ChainFx> _chains = new();
    private readonly List<SlashFx> _slashes = new();
    private readonly List<RingFx> _rings = new();
    private readonly List<Telegraph> _telegraphs = new();
    private readonly List<ChargeLane> _charges = new();
    private readonly List<LightningFx> _lightnings = new();
    private readonly List<Particle> _particles = new();
    private readonly List<Floater> _floaters = new();
    private readonly List<(Vector2 Pos, float Life)> _afterimages = new();
    private readonly List<(Vector2 Pos, bool IsTree)> _props = new();
    private readonly Dictionary<string, float> _skillCds = new();
    private readonly Dictionary<string, float> _orbitHitCds = new();
    private float _regenAcc;
    private bool _totemUsed;

    public bool Running { get; private set; }
    public bool Paused { get; private set; }
    public bool GodMode { get; set; }
    public int SpeedMult { get; private set; } = 1;
    public Dictionary<string, int> Perks { get; } = new();
    public float Elapsed { get; private set; }
    public StageDef Stage => _stage;

    private Vector2 _heroPos;
    private Vector2 _heroFacing = Vector2.Right;
    private float _hp, _maxHp, _invuln, _hitFlash, _walkAnim, _dashTime, _slowTimer;
    private Vector2 _dashVel;
    private int _bonusMaxHp, _weaponTier, _armorTier, _helmetTier;
    private float _dashCd;
    private const float DashMaxCd = 3.5f;
    private int _shieldCharges;
    private float _shieldRegenCd;

    private string? _petId;
    private int _petLv;
    private Vector2 _petPos;
    private float _petCd = 1.2f, _petHealCd = 7f;

    private int _level = 1, _combo, _maxComboRun, _runKills, _runMiniBosses, _runDashes;
    private float _xp, _xpNeed = 18f, _comboTimer, _fury, _furyTimer, _t, _shake, _hitStop, _pickAngle, _globalMagnet;
    private bool _mb1Done, _mb2Done, _s1, _s2, _s3;
    private Enemy? _activeBoss;
    private string? _activeBossKind;

    private int _lootEm, _lootOre;
    private readonly Dictionary<string, int> _lootCases = new() { ["wood"] = 0, ["iron"] = 0, ["diamond"] = 0, ["mythic"] = 0 };

    private float _spawnCd = 0.3f, _swordCd = 0.2f, _bowCd = 0.6f, _lightCd = 1.9f, _fireCd = 2.2f;
    private float _cometCd = 2.6f, _summonCd = 1.5f, _frostCd = 2.4f, _tntCd = 2.6f, _eventCd = 12f, _eliteCd = 36f;

    private bool _joyActive;
    private Vector2 _joyOrigin, _joyDir;
    private float _bannerTimer;

    public event Action<BattleHudSnapshot>? HudUpdated;
    public event Action<string>? BannerChanged;
    public event Action<Dictionary<string, int>>? SkillsChanged;
    public event Action<List<PerkChoice>>? LevelUpTriggered;
    public event Action<BattleResult>? Finished;

    public void StartBattle(GameStore store, RetroAudio audio, StageDef stage, StageCheckpoint? cp)
    {
        _store = store;
        _audio = audio;
        _stage = stage;
        _diff = GameConfig.Difficulties.GetValueOrDefault(store.State.Difficulty) ?? GameConfig.Difficulties["normal"];
        _stats = store.GetHeroStats();

        _enemies.Clear(); _drops.Clear(); _projs.Clear(); _eProjs.Clear(); _events.Clear();
        _hazards.Clear(); _fHazards.Clear(); _comets.Clear(); _tnts.Clear(); _allies.Clear();
        _boomerangs.Clear(); _turrets.Clear(); _beams.Clear(); _chains.Clear();
        _slashes.Clear(); _rings.Clear(); _telegraphs.Clear(); _charges.Clear(); _lightnings.Clear();
        _particles.Clear(); _floaters.Clear(); _afterimages.Clear(); _props.Clear();
        _skillCds.Clear(); _orbitHitCds.Clear(); _regenAcc = 0f; _totemUsed = false;
        Perks.Clear();

        if (cp != null && cp.Elapsed >= 5f)
        {
            Elapsed = cp.Elapsed; _mb1Done = cp.MiniBoss1Defeated; _mb2Done = cp.MiniBoss2Defeated;
            _level = cp.Level; _xp = cp.Xp; _xpNeed = cp.XpNeed; _bonusMaxHp = cp.BonusMaxHp;
            foreach (var (k, v) in cp.Perks) Perks[k] = v;
        }
        else
        {
            Elapsed = 0; _mb1Done = false; _mb2Done = false; _level = 1; _xp = 0; _xpNeed = 18f; _bonusMaxHp = 0;
            Perks["sword"] = 1;
        }

        _s1 = Elapsed > 57f; _s2 = Elapsed > 172f; _s3 = Elapsed > 287f;
        _weaponTier = Math.Max(0, store.GetEquippedTier("weapon"));
        _armorTier = store.GetEquippedTier("armor");
        _helmetTier = store.GetEquippedTier("helmet");

        _heroPos = Vector2.Zero;
        _maxHp = _stats.MaxHp + _bonusMaxHp;
        _hp = _maxHp;
        _invuln = cp != null ? 1.8f : 0.6f;
        _shieldCharges = Perks.GetValueOrDefault("shield") >= 6 ? 2 : Perks.GetValueOrDefault("shield") > 0 ? 1 : 0;

        _petId = store.State.ActivePetId;
        _petLv = _petId != null ? store.State.PetLevels.GetValueOrDefault(_petId, 1) : 0;
        _petPos = new Vector2(-34, 12);

        _activeBoss = null; _activeBossKind = null;
        _lootEm = 0; _lootOre = 0; _combo = 0; _maxComboRun = 0; _fury = 0; _furyTimer = 0;
        _runKills = 0; _runMiniBosses = 0; _runDashes = 0;
        _lootCases["wood"] = 0; _lootCases["iron"] = 0; _lootCases["diamond"] = 0; _lootCases["mythic"] = 0;
        SpeedMult = 1; Paused = false; Running = true; _joyActive = false;

        for (int i = 0; i < 42; i++)
        {
            float a = (float)(_rng.NextDouble() * MathF.Tau);
            float r = 140f + (float)_rng.NextDouble() * (ArenaHalf - 195f);
            _props.Add((new Vector2(MathF.Cos(a) * r, MathF.Sin(a) * r), _rng.NextDouble() < 0.72));
        }

        SkillsChanged?.Invoke(Perks);
        ShowBanner(cp != null ? $"Продолжаем с {GameConfig.FormatTime(Elapsed)}!" : $"{stage.Name}!", 2.2f);
    }

    public void SetPaused(bool p) { Paused = p; _joyActive = false; _joyDir = Vector2.Zero; }
    public int ToggleSpeed() { SpeedMult = SpeedMult == 1 ? 2 : SpeedMult == 2 ? 4 : 1; return SpeedMult; }
    public void SetSpeed(int m) => SpeedMult = Math.Clamp(m, 1, 4);

    public void TriggerDash()
    {
        if (!Running || Paused || _dashCd > 0f) return;
        Vector2 dir = _heroFacing.LengthSquared() > 0.01f ? _heroFacing.Normalized() : Vector2.Right;
        _dashTime = 0.2f; _dashVel = dir * 560f; _invuln = MathF.Max(_invuln, 0.5f);
        float agilityCdMult = Math.Max(0.45f, 1f - Perks.GetValueOrDefault("wild_agility") * 0.10f);
        _dashCd = DashMaxCd * agilityCdMult; _runDashes++; _shake = MathF.Max(_shake, 4f);
        _audio.Dash();
        FireCactusThorns();
        AddFloater(_heroPos + new Vector2(0, -26), "РЫВОК!", Color.FromHtml("#5CEEFF"));
    }

    public void ApplyPerk(string id)
    {
        if (id == "apple")
        {
            _bonusMaxHp += 25; _maxHp += 25; _hp = MathF.Min(_maxHp, _hp + _maxHp * 0.35f);
            AddFloater(_heroPos + new Vector2(0, -24), "+ОЗ!", Color.FromHtml("#7CFF9B"));
        }
        else
        {
            int next = Perks.GetValueOrDefault(id) + 1;
            Perks[id] = next;
            if (id == "shield") { _shieldCharges = next >= 6 ? 2 : 1; _shieldRegenCd = 0f; }
            if (id == "regen_spores") { _bonusMaxHp += 20; _maxHp += 20; _hp = MathF.Min(_maxHp, _hp + 20f); }
            if (next == 6 && GameConfig.Evolutions.TryGetValue(id, out var evo))
            {
                _audio.Legendary();
                ShowBanner($"★ ЭВОЛЮЦИЯ: {evo.Name}!", 2.8f);
            }
        }
        SkillsChanged?.Invoke(Perks);
        Paused = false;
    }

    public List<PerkChoice> GetPerkChoices()
    {
        var choices = new List<PerkChoice>();
        var used = new HashSet<string>();
        int curStageIdx = GameConfig.GetStageIndex(_stage.Id);

        foreach (var (id, evo) in GameConfig.Evolutions)
        {
            if (Perks.GetValueOrDefault(id) == 5 && choices.Count < 3)
            {
                choices.Add(new PerkChoice(id, evo.Name, evo.Icon, evo.Desc, 5, 6, true, false));
                used.Add(id);
            }
        }

        var eligible = GameConfig.Perks.Where(p =>
        {
            if (used.Contains(p.Id)) return false;
            int cap = GameConfig.Evolutions.ContainsKey(p.Id) ? 5 : p.MaxLv;
            if (Perks.GetValueOrDefault(p.Id) >= cap) return false;
            if (p.StageId == _stage.Id) return true;
            if (p.StageId == null) return p.MinLevel <= _level;
            int pIdx = GameConfig.GetStageIndex(p.StageId);
            return pIdx <= curStageIdx || p.MinLevel <= _level;
        }).ToList();

        // Guarantee at least 1 signature ability from the current stage (when available)
        var stageFresh = eligible.Where(p => p.StageId == _stage.Id).OrderBy(_ => _rng.Next()).ToList();
        if (stageFresh.Count > 0 && choices.Count < 3)
        {
            var pick = stageFresh[0];
            int cur = Perks.GetValueOrDefault(pick.Id);
            choices.Add(new PerkChoice(pick.Id, pick.Name, pick.Icon, pick.Desc, cur, cur + 1, false, cur == 0));
            used.Add(pick.Id);
        }

        var fresh = eligible.Where(p => !used.Contains(p.Id) && p.MinLevel == _level).ToList();
        if (fresh.Count > 0 && choices.Count < 3)
        {
            var pick = fresh[_rng.Next(fresh.Count)];
            int cur = Perks.GetValueOrDefault(pick.Id);
            choices.Add(new PerkChoice(pick.Id, pick.Name, pick.Icon, pick.Desc, cur, cur + 1, false, true));
            used.Add(pick.Id);
        }

        var pool = eligible.Where(p => !used.Contains(p.Id)).OrderBy(_ => _rng.Next()).ToList();
        foreach (var p in pool)
        {
            if (choices.Count >= 3) break;
            int cur = Perks.GetValueOrDefault(p.Id);
            choices.Add(new PerkChoice(p.Id, p.Name, p.Icon, p.Desc, cur, cur + 1, false, p.StageId == _stage.Id && cur == 0));
        }
        return choices;
    }

    public List<PerkChoice>? RerollPerks()
    {
        if (_lootEm >= 15) _lootEm -= 15;
        else if (!_store.SpendEmeralds(15)) return null;
        _audio.Click();
        return GetPerkChoices();
    }

    // ===== DEV HOOKS =====
    public void DevJumpToTime(float sec)
    {
        float target = Math.Clamp(sec, 0f, _stage.Duration);
        _enemies.Clear(); _eProjs.Clear(); _telegraphs.Clear(); _charges.Clear(); _hazards.Clear();
        _activeBoss = null; _activeBossKind = null; Elapsed = target;
        _mb1Done = target > 120f; _mb2Done = target > 240f;
        _s1 = target > 57f; _s2 = target > 172f; _s3 = target > 287f;
        _spawnCd = 0.2f;
        ShowBanner($"DEV: переход на {GameConfig.FormatTime(target)}", 2f);
    }

    public void DevGivePerk(string id)
    {
        if (id == "apple") { ApplyPerk("apple"); Paused = true; return; }
        int cap = GameConfig.Evolutions.ContainsKey(id) ? 6 : (GameConfig.Perks.FirstOrDefault(p => p.Id == id)?.MaxLv ?? 5);
        int next = Math.Min(cap, Perks.GetValueOrDefault(id) + 1);
        Perks[id] = next;
        if (id == "shield") { _shieldCharges = next >= 6 ? 2 : 1; _shieldRegenCd = 0f; }
        if (next == 6 && GameConfig.Evolutions.TryGetValue(id, out var evo)) { _audio.Legendary(); ShowBanner($"★ {evo.Name}!", 2.2f); }
        SkillsChanged?.Invoke(Perks);
    }

    public int DevEvolveAll()
    {
        int cnt = 0;
        foreach (string id in GameConfig.Evolutions.Keys)
        {
            if (Perks.GetValueOrDefault(id) > 0 && Perks[id] < 6)
            {
                Perks[id] = 6;
                if (id == "shield") _shieldCharges = 2;
                cnt++;
            }
        }
        _audio.Legendary(); SkillsChanged?.Invoke(Perks);
        return cnt;
    }

    public void DevForceLevelUp(int levels)
    {
        _level += levels; _xp = 0; _audio.LevelUp();
        if (levels == 1) { Paused = true; LevelUpTriggered?.Invoke(GetPerkChoices()); }
        else ShowBanner($"DEV: Уровень → {_level}", 1.8f);
    }

    public void DevFullFury() { _fury = 100f; _furyTimer = 5.5f; _audio.Fury(); ShowBanner("🔥 ЯРОСТЬ!", 2f); }
    public void DevFullHeal() { _hp = _maxHp; AddFloater(_heroPos + new Vector2(0, -24), "ФУЛЛ ОЗ!", Color.FromHtml("#7CFF9B")); }
    public void DevKillAll() { foreach (var e in _enemies.ToList()) if (!e.Dead) KillEnemy(e); }
    public void DevSpawnElite() => SpawnElite();
    public void DevSpawnSwarm() => SpawnSwarmRing(18);
    public void DevGrantStagePerks()
    {
        var list = GameConfig.GetStagePerks(_stage.Id);
        if (list.Length == 0) list = GameConfig.Perks.Take(5).ToArray();
        foreach (var p in list) DevGivePerk(p.Id);
        ShowBanner($"DEV: +1 к {list.Length} способн. карты!", 2.2f);
    }
    public void Retreat() => FinishRun(false, true);

    private void ShowBanner(string text, float dur) { _bannerTimer = dur; BannerChanged?.Invoke(text); }
    private void AddFloater(Vector2 pos, string text, Color col) => _floaters.Add(new Floater { Pos = pos, Text = text, Col = col, Life = 0.72f });
    private void AddParticle(Vector2 pos, Color col, float mult = 1f)
    {
        float a = (float)(_rng.NextDouble() * MathF.Tau);
        float s = (35f + (float)_rng.NextDouble() * 88f) * mult;
        _particles.Add(new Particle { Pos = pos, Vel = new Vector2(MathF.Cos(a) * s, MathF.Sin(a) * s), Life = 0.42f, Size = 5f, Col = col });
    }

    public override void _GuiInput(InputEvent @event)
    {
        if (!Running || Paused) return;
        if (@event is InputEventMouseButton mb)
        {
            if (mb.ButtonIndex == MouseButton.Left)
            {
                if (mb.Pressed) { _joyActive = true; _joyOrigin = mb.Position; _joyDir = Vector2.Zero; }
                else { _joyActive = false; _joyDir = Vector2.Zero; }
            }
        }
        else if (@event is InputEventMouseMotion mm && _joyActive)
        {
            Vector2 v = mm.Position - _joyOrigin;
            float d = v.Length();
            _joyDir = d > 0f ? v / d * (Math.Min(48f, d) / 48f) : Vector2.Zero;
        }
        else if (@event is InputEventScreenTouch st)
        {
            if (st.Pressed) { _joyActive = true; _joyOrigin = st.Position; _joyDir = Vector2.Zero; }
            else { _joyActive = false; _joyDir = Vector2.Zero; }
        }
        else if (@event is InputEventScreenDrag sd && _joyActive)
        {
            Vector2 v = sd.Position - _joyOrigin;
            float d = v.Length();
            _joyDir = d > 0f ? v / d * (Math.Min(48f, d) / 48f) : Vector2.Zero;
        }
    }

    public override void _Process(double delta)
    {
        if (!Running) return;
        float rawDt = Math.Min(0.05f, (float)delta);
        if (!Paused)
        {
            if (_hitStop > 0f) _hitStop -= rawDt;
            else UpdateSim(rawDt * SpeedMult);
        }
        QueueRedraw();
        PushHud();
    }

    private void PushHud()
    {
        string ms = "БОСС!";
        if (_activeBoss == null)
        {
            if (!_mb1Done && Elapsed < 120f) ms = $"МБ1: {GameConfig.FormatTime(120f - Elapsed)}";
            else if (!_mb2Done && Elapsed < 240f) ms = $"МБ2: {GameConfig.FormatTime(240f - Elapsed)}";
            else if (Elapsed < _stage.Duration) ms = $"Босс: {GameConfig.FormatTime(_stage.Duration - Elapsed)}";
        }
        else ms = _activeBossKind == "boss" ? "ФИНАЛ БОСС" : "МИНИ-БОСС";

        HudUpdated?.Invoke(new BattleHudSnapshot
        {
            Elapsed = Elapsed, Duration = _stage.Duration, Hp = _hp, MaxHp = _maxHp,
            Xp = _xp, XpNeed = _xpNeed, Level = _level, Emeralds = _lootEm, Ore = _lootOre,
            CasesCount = _lootCases.Values.Sum(),
            BossName = _activeBoss != null && !_activeBoss.Dead ? _activeBoss.Name : null,
            BossHpPct = _activeBoss != null ? Math.Clamp(_activeBoss.Hp / _activeBoss.MaxHp, 0f, 1f) : 0f,
            Combo = _combo, Fury = _fury, FuryActive = _furyTimer > 0f,
            DashCd = _dashCd, DashMaxCd = DashMaxCd, Milestone = ms,
        });
    }

    private void UpdateSim(float dt)
    {
        _t += dt;
        if (_activeBoss == null) Elapsed = Math.Min(_stage.Duration, Elapsed + dt);
        if (_bannerTimer > 0f) { _bannerTimer -= dt; if (_bannerTimer <= 0f) BannerChanged?.Invoke(""); }
        _shake = Math.Max(0f, _shake - dt * 20f);
        _dashCd = Math.Max(0f, _dashCd - dt);
        _globalMagnet = Math.Max(0f, _globalMagnet - dt);
        _slowTimer = Math.Max(0f, _slowTimer - dt);
        if (_combo > 0) { _comboTimer -= dt; if (_comboTimer <= 0f) _combo = 0; }
        if (_furyTimer > 0f) { _furyTimer -= dt; _fury = Math.Max(0f, _furyTimer / 5.5f * 100f); }

        UpdateHero(dt);
        UpdatePet(dt);
        UpdateSpawning(dt);
        UpdateEvents(dt);
        UpdateWeapons(dt);
        UpdateAbilities(dt);
        UpdateEnemies(dt);
        UpdateProjectiles(dt);
        UpdateHazards(dt);
        UpdateTelegraphs(dt);
        UpdateDrops(dt);
        UpdateFx(dt);
    }

    private void UpdateHero(float dt)
    {
        if (_dashTime > 0f)
        {
            _dashTime -= dt; _heroPos += _dashVel * dt;
            _afterimages.Add((_heroPos, 0.24f));
            if (_dashTime <= 0f)
            {
                _rings.Add(new RingFx { Pos = _heroPos, Radius = 100f, Life = 0.28f, MaxLife = 0.28f, Col = Color.FromHtml("#5CEEFF") });
                foreach (var e in _enemies)
                    if (!e.Dead && e.Pos.DistanceTo(_heroPos) <= 108f + e.Size * 0.4f)
                        DamageEnemy(e, RollDmg(1.65f), (e.Pos - _heroPos).Normalized() * 195f);
            }
        }
        else
        {
            Vector2 move = _joyActive ? _joyDir : Vector2.Zero;
            if (!_joyActive)
            {
                if (Input.IsKeyPressed(Key.A) || Input.IsKeyPressed(Key.Left)) move.X -= 1;
                if (Input.IsKeyPressed(Key.D) || Input.IsKeyPressed(Key.Right)) move.X += 1;
                if (Input.IsKeyPressed(Key.W) || Input.IsKeyPressed(Key.Up)) move.Y -= 1;
                if (Input.IsKeyPressed(Key.S) || Input.IsKeyPressed(Key.Down)) move.Y += 1;
                if (Input.IsKeyPressed(Key.Space)) TriggerDash();
                if (move.LengthSquared() > 1f) move = move.Normalized();
            }
            float spd = _stats.MoveSpeed * (1f + Perks.GetValueOrDefault("haste") * 0.15f + Perks.GetValueOrDefault("wild_agility") * 0.08f) * (_furyTimer > 0f ? 1.25f : 1f) * (_slowTimer > 0f ? 0.65f : 1f);
            _heroPos += move * spd * dt;
            if (move.Length() > 0.1f) { _heroFacing = move.Normalized(); _walkAnim += dt * 11f; }
            else _walkAnim = 0f;
        }
        _heroPos.X = Math.Clamp(_heroPos.X, -ArenaHalf + 28f, ArenaHalf - 28f);
        _heroPos.Y = Math.Clamp(_heroPos.Y, -ArenaHalf + 28f, ArenaHalf - 28f);
        _hitFlash = Math.Max(0f, _hitFlash - dt);
        _invuln = Math.Max(0f, _invuln - dt);
    }

    private void UpdatePet(float dt)
    {
        if (_petId == null) return;
        Vector2 t = _heroPos - _heroFacing * 36f + new Vector2(0, MathF.Sin(_t * 4f) * 6f);
        _petPos = _petPos.Lerp(t, Math.Min(1f, dt * 6f));
        float dm = 0.65f + (_petLv - 1) * 0.18f;
        if (_petId == "wolf")
        {
            _petCd -= dt;
            if (_petCd <= 0f)
            {
                var tar = FindNearest(200f);
                if (tar != null) { _petPos = _petPos.Lerp(tar.Pos, 0.6f); DamageEnemy(tar, ((int)(_stats.Dmg * dm), false), Vector2.Zero); _petCd = Math.Max(0.65f, 1.35f - _petLv * 0.06f); }
                else _petCd = 0.25f;
            }
        }
        else if (_petId == "allay")
        {
            foreach (var d in _drops) if (d.Pos.DistanceTo(_petPos) < 150f + _petLv * 14f) d.Pos += (_heroPos - d.Pos) * dt * 4f;
            _petHealCd -= dt;
            if (_petHealCd <= 0f)
            {
                if (_hp < _maxHp) { float h = _maxHp * (0.04f + _petLv * 0.008f); _hp = Math.Min(_maxHp, _hp + h); AddFloater(_heroPos + new Vector2(0, -24), $"+{(int)h} ОЗ", Color.FromHtml("#7CFF9B")); }
                _petHealCd = Math.Max(4.5f, 7.2f - _petLv * 0.25f);
            }
        }
        else if (_petId == "mini_golem")
        {
            _petCd -= dt;
            if (_petCd <= 0f)
            {
                var tar = FindNearest(260f);
                if (tar != null)
                {
                    _rings.Add(new RingFx { Pos = tar.Pos, Radius = 66f, Life = 0.28f, MaxLife = 0.28f, Col = Color.FromHtml("#FFD43B") });
                    foreach (var e in _enemies)
                        if (!e.Dead && e.Pos.DistanceTo(tar.Pos) <= 72f) { DamageEnemy(e, ((int)(_stats.Dmg * dm * 1.35f), false), (e.Pos - tar.Pos).Normalized() * 140f); e.StunTimer = MathF.Max(e.StunTimer, 0.35f); }
                    _petCd = Math.Max(1.8f, 3.0f - _petLv * 0.12f);
                }
                else _petCd = 0.3f;
            }
        }
    }

    private void UpdateSpawning(float dt)
    {
        if (!_s1 && Elapsed >= 55f) { _s1 = true; SpawnSwarmRing(16); }
        if (!_s2 && Elapsed >= 170f) { _s2 = true; SpawnSwarmRing(22); }
        if (!_s3 && Elapsed >= 285f) { _s3 = true; SpawnSwarmRing(28); }

        _eliteCd -= dt;
        if (_eliteCd <= 0f && _activeBoss == null) { SpawnElite(); _eliteCd = 36f + (float)_rng.NextDouble() * 10f; }

        if (_activeBoss == null && !_mb1Done && Elapsed >= 120f) { _activeBoss = SpawnBoss(_stage.MiniBoss1, "mb1"); _activeBossKind = "mb1"; ShowBanner($"МИНИ-БОСС 1: {_stage.MiniBoss1.Name}!", 3.2f); _audio.BossHorn(); return; }
        if (_activeBoss == null && !_mb2Done && Elapsed >= 240f) { _activeBoss = SpawnBoss(_stage.MiniBoss2, "mb2"); _activeBossKind = "mb2"; ShowBanner($"МИНИ-БОСС 2: {_stage.MiniBoss2.Name}!", 3.2f); _audio.BossHorn(); return; }
        if (_activeBoss == null && Elapsed >= _stage.Duration) { _activeBoss = SpawnBoss(_stage.Boss, "boss"); _activeBossKind = "boss"; ShowBanner($"БОСС: {_stage.Boss.Name}!", 3.6f); _audio.BossHorn(); _audio.Boom(); return; }

        _spawnCd -= dt;
        int maxMobs = _activeBoss != null ? 26 : 68;
        if (_spawnCd <= 0f && _enemies.Count < maxMobs)
        {
            float prog = Math.Clamp(Elapsed / _stage.Duration, 0f, 1f);
            int cnt = 3 + (int)(prog * 4f);
            for (int i = 0; i < cnt; i++) SpawnMob(prog, null);
            _spawnCd = _activeBoss != null ? 1.45f : Math.Max(0.32f, 1.05f - prog * 0.72f);
        }
    }

    private void SpawnSwarmRing(int count)
    {
        ShowBanner("⚠ ВОЛНА ОКРУЖЕНИЯ!", 2.5f); _audio.BossHorn();
        float prog = Math.Clamp(Elapsed / _stage.Duration, 0f, 1f);
        string t = PickMobType();
        for (int i = 0; i < count; i++)
        {
            float a = i * MathF.Tau / count;
            SpawnMob(prog, t, _heroPos + new Vector2(MathF.Cos(a) * 250f, MathF.Sin(a) * 250f), 0.85f);
        }
    }

    private void SpawnElite()
    {
        var affixes = new[] { ("fast", "⚡ БЫСТРЫЙ", "#38BDF8", 1.45f, 2.2f), ("tank", "🛡 БРОНЯ", "#CBD5E1", 0.85f, 4.0f), ("fire", "🔥 ОГНЕННЫЙ", "#FF6B1A", 1.05f, 2.7f), ("frost", "❄️ МОРОЗ", "#7DD3FC", 1.0f, 2.6f) };
        var af = affixes[_rng.Next(affixes.Length)];
        string t = _stage.Pool[^1].Mobs[0];
        var e = SpawnMob(Math.Clamp(Elapsed / _stage.Duration, 0f, 1f), t, null, af.Item5, 1.45f);
        e.EliteAffix = af.Item1; e.EliteLabel = af.Item2; e.EliteColor = Color.FromHtml(af.Item3); e.Speed *= af.Item4; e.KbResist = 0.25f;
        _audio.Crit(); ShowBanner($"ЭЛИТА: {af.Item2}!", 2.4f);
    }

    private Enemy SpawnMob(float prog, string? forceType, Vector2? forcePos = null, float hpBonus = 1f, float szMult = 1f)
    {
        string type = forceType ?? PickMobType();
        Vector2 pos = forcePos ?? (_heroPos + Vector2.FromAngle((float)(_rng.NextDouble() * MathF.Tau)) * (MathF.Max(Size.X, Size.Y) * 0.55f + 44f));
        pos.X = Math.Clamp(pos.X, -ArenaHalf + 32f, ArenaHalf - 32f);
        pos.Y = Math.Clamp(pos.Y, -ArenaHalf + 32f, ArenaHalf - 32f);

        float hpM = (1f + prog * 2.35f) * _stage.EnemyHpScale * _diff.HpMult * hpBonus;
        float dmM = (1f + prog * 0.75f) * _stage.EnemyDmgScale * _diff.DmgMult;
        var (hp, dmg, spd, xp, em, sz) = type switch
        {
            "zombie" => (52, 11, 64f, 7, 1, 36f),
            "shield_zombie" => (105, 13, 48f, 12, 2, 40f),
            "skeleton" => (40, 10, 56f, 8, 1, 36f),
            "frost_skeleton" => (54, 12, 58f, 9, 2, 36f),
            "spider" => (38, 12, 96f, 8, 1, 36f),
            "creeper" => (46, 24, 72f, 10, 2, 36f),
            "enderman" => (64, 16, 78f, 13, 2, 38f),
            "witch" => (58, 12, 52f, 12, 2, 38f),
            "piglin" => (66, 14, 74f, 9, 2, 37f),
            "blaze" => (56, 13, 66f, 11, 2, 36f),
            "snow_golem" => (84, 15, 58f, 12, 3, 42f),
            "husk" => (70, 14, 62f, 10, 2, 37f),
            "spore_slime" => (62, 13, 66f, 10, 2, 34f),
            "mushroom_cow" => (76, 13, 58f, 11, 2, 38f),
            "jungle_spider" => (58, 15, 102f, 11, 2, 36f),
            "drowned" => (74, 14, 68f, 12, 2, 37f),
            "guardian" => (82, 16, 62f, 13, 3, 38f),
            "vindicator" => (86, 18, 86f, 14, 3, 38f),
            "evoker" => (74, 17, 56f, 15, 3, 38f),
            "crystal_slime" => (78, 15, 70f, 14, 3, 36f),
            "magma_cube" => (88, 17, 68f, 15, 3, 38f),
            "sculk_crawler" => (80, 18, 94f, 16, 3, 38f),
            "wither_skeleton" => (96, 20, 76f, 17, 3, 40f),
            "shulker" => (92, 19, 44f, 18, 4, 38f),
            _ => (30, 8, 62f, 5, 1, 32f),
        };
        var e = new Enemy
        {
            Type = type, Pos = pos, Hp = hp * hpM, MaxHp = hp * hpM, Dmg = (int)MathF.Round(dmg * dmM),
            Speed = spd * 1.16f, Xp = xp, Em = (int)MathF.Round(em * _stage.RewardScale * _diff.RewardMult),
            Size = sz * szMult, KbResist = type is "shield_zombie" or "shulker" ? 0.2f : 1f,
            Ranged = type is "skeleton" or "frost_skeleton" or "blaze" or "guardian" or "evoker" or "shulker" or "drowned", ShootCd = 2.2f,
            Creeper = type == "creeper", Witch = type == "witch", FlaskCd = 3.2f, TpCd = 3.4f,
            Phase = (float)(_rng.NextDouble() * MathF.Tau),
        };
        _enemies.Add(e);
        return e;
    }

    private string PickMobType()
    {
        var chosen = _stage.Pool[0].Mobs;
        foreach (var seg in _stage.Pool) if (Elapsed >= seg.TimeSec) chosen = seg.Mobs;
        return chosen[_rng.Next(chosen.Length)];
    }

    private Enemy SpawnBoss(BossDef def, string kind)
    {
        Vector2 pos = _heroPos + new Vector2(0, -240f);
        pos.X = Math.Clamp(pos.X, -ArenaHalf + 85f, ArenaHalf - 85f);
        pos.Y = Math.Clamp(pos.Y, -ArenaHalf + 85f, ArenaHalf - 85f);
        float hp = def.Hp * _diff.HpMult;
        var b = new Enemy
        {
            Type = def.Type, Name = def.Name, CaseDrop = def.CaseDrop, Pos = pos, Hp = hp, MaxHp = hp,
            Dmg = (int)MathF.Round(def.Dmg * _diff.DmgMult), Speed = def.Speed,
            Xp = kind == "boss" ? 140 : 60,
            Em = (int)MathF.Round((kind == "boss" ? 70 : 28) * _stage.RewardScale * _diff.RewardMult),
            Size = 38f * def.Scale, KbResist = kind == "boss" ? 0.05f : 0.15f, BossKind = kind,
        };
        _enemies.Add(b);
        return b;
    }

    private (int Dmg, bool IsCrit) RollDmg(float mult)
    {
        int echoLv = Perks.GetValueOrDefault("crystal_echo");
        int midasLv = Perks.GetValueOrDefault("midas_touch");
        int basaltLv = Perks.GetValueOrDefault("basalt_armor");
        bool crit = _rng.Next(100) < (_stats.Crit + Perks.GetValueOrDefault("vampirism") * 6 + echoLv * 5);
        float critMult = _stats.CritMult + echoLv * 0.15f;
        float bonus = 1f;
        if (midasLv > 0) bonus += Math.Min(0.6f, (_combo / 10) * 0.01f * midasLv);
        if (basaltLv > 0 && _maxHp > 0f) bonus += (1f - _hp / _maxHp) * 0.12f * basaltLv;
        return (Math.Max(1, (int)MathF.Round(_stats.Dmg * mult * bonus * (crit ? critMult : 1f))), crit);
    }

    private Enemy? FindNearest(float range)
    {
        Enemy? best = null; float bd = range;
        foreach (var e in _enemies)
        {
            if (e.Dead) continue;
            float d = e.Pos.DistanceTo(_heroPos);
            if (d < bd) { bd = d; best = e; }
        }
        return best;
    }

    private void DamageEnemy(Enemy e, (int Dmg, bool IsCrit) hit, Vector2 knock)
    {
        if (e.Dead) return;
        int soulLv = Perks.GetValueOrDefault("soul_harvest");
        int dmg = hit.Dmg;
        if (soulLv > 0 && e.Hp / Math.Max(1f, e.MaxHp) < 0.30f)
            dmg = (int)MathF.Round(dmg * (e.BossKind != null ? 1.15f : 1.35f));
        e.Hp -= dmg; e.HitFlash = 0.09f; e.Knock += knock * e.KbResist;
        AddFloater(e.Pos + new Vector2((float)(_rng.NextDouble() - 0.5) * 14f, -e.Size * 0.45f), dmg.ToString(), hit.IsCrit ? Color.FromHtml("#FFE14D") : Colors.White);
        int ls = _stats.Lifesteal + Perks.GetValueOrDefault("vampirism") * 4 + soulLv * 3;
        if (ls > 0 && _hp < _maxHp) _hp = Math.Min(_maxHp, _hp + Math.Max(1, dmg * ls / 100f));
        if (e.BossKind != null && !e.Enraged && e.Hp > 0 && e.Hp <= e.MaxHp * 0.6f)
        {
            e.Enraged = true; e.Speed *= 1.28f; _audio.BossHorn(); _shake = 9f;
            ShowBanner($"🔥 ФАЗА 2: {e.Name} В ЯРОСТИ!", 2.5f);
            float p = Math.Clamp(Elapsed / _stage.Duration, 0f, 1f);
            for (int i = 0; i < 6; i++) SpawnMob(p, null);
        }
        if (e.Hp <= 0) KillEnemy(e);
    }

    private void KillEnemy(Enemy e)
    {
        if (e.Dead) return;
        e.Dead = true; _runKills++; _combo++; _maxComboRun = Math.Max(_maxComboRun, _combo); _comboTimer = 2.6f;
        if (_furyTimer <= 0f)
        {
            float soulFuryMult = 1f + Perks.GetValueOrDefault("soul_harvest") * 0.25f;
            _fury = Math.Min(100f, _fury + (e.BossKind != null ? 28f : e.EliteAffix != null ? 16f : 3.2f) * soulFuryMult);
            if (_fury >= 100f) { _furyTimer = 5.5f; _audio.Fury(); ShowBanner("🔥 ЯРОСТЬ! ×1.8 АТАКА!", 2.2f); }
        }
        _audio.Hit();
        for (int i = 0; i < (e.BossKind != null ? 22 : 7); i++) AddParticle(e.Pos, e.EliteAffix != null ? e.EliteColor : Color.FromHtml("#FFD43B"), e.BossKind != null ? 2f : 1.1f);
        _drops.Add(new Drop { Kind = "xp", Pos = e.Pos, Val = e.Xp });
        float emM = _stats.EmeraldMult * (_furyTimer > 0f ? 1.5f : 1f) * (1f + Perks.GetValueOrDefault("midas_touch") * 0.15f);
        if (e.BossKind != null || e.EliteAffix != null || _rng.NextDouble() < 0.36)
            _drops.Add(new Drop { Kind = "emerald", Pos = e.Pos + new Vector2(6, 0), Val = Math.Max(1, (int)MathF.Round(e.Em * emM)) });
        if (e.BossKind != null || e.EliteAffix != null || _rng.NextDouble() < 0.2)
            _drops.Add(new Drop { Kind = "ore", Pos = e.Pos + new Vector2(-6, 0), Val = Math.Max(1, (int)MathF.Round((e.BossKind == "boss" ? 24 : e.BossKind != null ? 12 : e.EliteAffix != null ? 8 : 2) * _stats.OreBonus * _stage.RewardScale * _diff.RewardMult)) });
        if (e.EliteAffix != null) _drops.Add(new Drop { Kind = "elite_crate", Pos = e.Pos, Val = 1 });
        else if (_rng.NextDouble() < 0.022) _drops.Add(new Drop { Kind = "apple", Pos = e.Pos, Val = 28 });

        if (e.BossKind is "mb1" or "mb2")
        {
            _runMiniBosses++; _hitStop = 0.05f;
            if (e.BossKind == "mb1") _mb1Done = true; else _mb2Done = true;
            _activeBoss = null; _activeBossKind = null;
            _drops.Add(new Drop { Kind = $"case_{e.CaseDrop ?? "wood"}", CaseId = e.CaseDrop ?? "wood", Pos = e.Pos, Val = 1, Life = 90f });
            _audio.Legendary(); ShowBanner("Выпал кейс! Дальше!", 2.5f);
        }
        else if (e.BossKind == "boss")
        {
            string cid = e.CaseDrop ?? "iron";
            _lootCases[cid] = _lootCases.GetValueOrDefault(cid) + 1;
            if (_diff.Id == "heroic" && _rng.NextDouble() < 0.4)
            {
                int idx = GameConfig.GetStageIndex(_stage.Id);
                string bonus = idx >= 6 ? "mythic" : idx >= 2 ? "diamond" : "iron";
                _lootCases[bonus] = _lootCases.GetValueOrDefault(bonus) + 1;
            }
            _audio.Victory(); FinishRun(true, false);
        }
    }

    private void UpdateWeapons(float dt)
    {
        float haste = (1f + Perks.GetValueOrDefault("haste") * 0.15f) * (_furyTimer > 0f ? 1.8f : 1f);

        // Sword
        _swordCd -= dt;
        if (_swordCd <= 0f)
        {
            int lv = Math.Max(1, Perks.GetValueOrDefault("sword", 1));
            bool evo = lv >= 6;
            var tar = FindNearest(evo ? 185f : 138f + lv * 14f);
            if (tar != null)
            {
                float ang = (tar.Pos - _heroPos).Angle();
                float reach = evo ? 128f : 78f + lv * 12f;
                float arc = evo ? MathF.PI : 0.9f + lv * 0.08f;
                _slashes.Add(new SlashFx { Pos = _heroPos, Ang = ang, Reach = reach, Arc = arc, Life = 0.2f, MaxLife = 0.2f, Col = evo ? Color.FromHtml("#E879F9") : GameConfig.Rarities[_weaponTier].Color });
                if (evo) _projs.Add(new Proj { Pos = _heroPos, Vel = Vector2.FromAngle(ang) * 340f, Ang = ang, DmgMult = 1.5f, Life = 0.8f, Pierce = 5, Col = Color.FromHtml("#E879F9"), Big = true });
                _audio.Swing();
                foreach (var e in _enemies)
                {
                    if (e.Dead) continue;
                    Vector2 d = e.Pos - _heroPos;
                    if (d.Length() <= reach + e.Size * 0.45f)
                    {
                        float da = Mathf.Wrap(d.Angle() - ang, -MathF.PI, MathF.PI);
                        if (evo || MathF.Abs(da) <= arc || d.Length() < 36f)
                            DamageEnemy(e, RollDmg(evo ? 2.5f : 1f + (lv - 1) * 0.25f), Vector2.FromAngle(ang) * 75f);
                    }
                }
                _swordCd = 1f / (_stats.AtkSpeed * haste);
            }
            else _swordCd = 0.1f;
        }

        // Bow
        int bowLv = Perks.GetValueOrDefault("bow");
        if (bowLv > 0)
        {
            bool evo = bowLv >= 6;
            _bowCd -= dt;
            if (_bowCd <= 0f)
            {
                var tar = FindNearest(420f);
                if (tar != null)
                {
                    float baseAng = (tar.Pos - _heroPos).Angle();
                    int cnt = evo ? 5 : Math.Min(4, 1 + bowLv / 2);
                    for (int i = 0; i < cnt; i++)
                    {
                        float a = baseAng + (i - (cnt - 1) / 2f) * (evo ? 0.14f : 0.18f);
                        _projs.Add(new Proj { Pos = _heroPos, Vel = Vector2.FromAngle(a) * (evo ? 480f : 420f), Ang = a, DmgMult = evo ? 1.55f : 0.78f + bowLv * 0.18f, Life = 1.35f, Pierce = evo ? 3 : 0, Col = evo ? Color.FromHtml("#FFE14D") : Color.FromHtml("#38E8FF") });
                    }
                    _audio.Bow();
                }
                _bowCd = (evo ? 0.36f : Math.Max(0.4f, 0.98f - bowLv * 0.1f)) / (_furyTimer > 0f ? 1.4f : 1f);
            }
        }

        // Pickaxes
        int pickLv = Perks.GetValueOrDefault("pickaxes");
        if (pickLv > 0)
        {
            bool evo = pickLv >= 6;
            _pickAngle += dt * (evo ? 4.2f : 2.8f + pickLv * 0.35f);
            int cnt = evo ? 6 : Math.Min(5, 1 + (pickLv + 1) / 2);
            float rad = evo ? 82f : 66f + pickLv * 6f;
            for (int i = 0; i < cnt; i++)
            {
                float a = _pickAngle + i * MathF.Tau / cnt;
                Vector2 pp = _heroPos + Vector2.FromAngle(a) * rad;
                if (evo) _eProjs.RemoveAll(ep => ep.Pos.DistanceTo(pp) < 22f);
                foreach (var e in _enemies)
                    if (!e.Dead && e.PickCd <= 0f && e.Pos.DistanceTo(pp) < e.Size * 0.5f + 16f)
                    { DamageEnemy(e, RollDmg(evo ? 1.4f : 0.65f + pickLv * 0.14f), Vector2.FromAngle(a) * 75f); e.PickCd = evo ? 0.25f : 0.38f; }
            }
        }

        // Lightning
        int lightLv = Perks.GetValueOrDefault("lightning");
        if (lightLv > 0)
        {
            bool evo = lightLv >= 6;
            _lightCd -= dt;
            if (_lightCd <= 0f)
            {
                var alive = _enemies.Where(e => !e.Dead).ToList();
                int strikes = evo ? Math.Min(alive.Count, 4) : Math.Min(alive.Count, 1 + lightLv / 2);
                for (int i = 0; i < strikes; i++)
                {
                    var e = alive[_rng.Next(alive.Count)];
                    _lightnings.Add(new LightningFx { Pos = e.Pos, Life = 0.26f, Col = evo ? Color.FromHtml("#38E8FF") : Color.FromHtml("#FFE44D") });
                    DamageEnemy(e, RollDmg(evo ? 2.4f : 1.4f + lightLv * 0.3f), Vector2.Zero);
                    if (evo) e.StunTimer = Math.Max(e.StunTimer, 0.45f);
                }
                if (strikes > 0) _audio.Crit();
                _lightCd = evo ? 0.95f : Math.Max(1.1f, 2.5f - lightLv * 0.25f);
            }
        }

        // Fire ring
        int fireLv = Perks.GetValueOrDefault("fire");
        if (fireLv > 0)
        {
            bool evo = fireLv >= 6;
            _fireCd -= dt;
            if (_fireCd <= 0f)
            {
                float rad = evo ? 185f : 96f + fireLv * 18f;
                _rings.Add(new RingFx { Pos = _heroPos, Radius = rad, Life = 0.38f, MaxLife = 0.38f, Col = evo ? Color.FromHtml("#FF4D4D") : Color.FromHtml("#FF7B1C") });
                foreach (var e in _enemies)
                    if (!e.Dead && e.Pos.DistanceTo(_heroPos) <= rad + e.Size * 0.4f)
                        DamageEnemy(e, RollDmg(evo ? 2.15f : 1f + fireLv * 0.25f), Vector2.Zero);
                _fireCd = evo ? 1.2f : Math.Max(1.4f, 2.8f - fireLv * 0.24f);
            }
        }
    }

    private void UpdateAbilities(float dt)
    {
        // Shield regen
        int shLv = Perks.GetValueOrDefault("shield");
        if (shLv > 0)
        {
            int max = shLv >= 6 ? 2 : 1;
            float regen = shLv >= 6 ? 6.5f : Math.Max(5.5f, 11.5f - shLv * 1.1f);
            if (_shieldCharges < max)
            {
                _shieldRegenCd += dt;
                if (_shieldRegenCd >= regen) { _shieldCharges++; _shieldRegenCd = 0f; AddFloater(_heroPos + new Vector2(0, -28), "ЩИТ ГОТОВ!", Color.FromHtml("#38BDF8")); }
            }
        }

        // Comets
        int cLv = Perks.GetValueOrDefault("comet");
        if (cLv > 0)
        {
            bool evo = cLv >= 6;
            _cometCd -= dt;
            if (_cometCd <= 0f)
            {
                int cnt = evo ? 4 : 1 + (cLv - 1) / 2;
                var alive = _enemies.Where(e => !e.Dead).ToList();
                for (int i = 0; i < cnt; i++)
                {
                    Vector2 tx = alive.Count > 0 ? alive[_rng.Next(alive.Count)].Pos : _heroPos + new Vector2(_rng.Next(-140, 140), _rng.Next(-140, 140));
                    _comets.Add(new Comet { Target = tx, Pos = tx + new Vector2(160, -280), Timer = 0.48f + i * 0.12f, MaxTimer = 0.48f + i * 0.12f, Radius = evo ? 96f : 64f + cLv * 5f, DmgMult = evo ? 2.6f : 1.6f + cLv * 0.3f });
                }
                _cometCd = evo ? 2.2f : Math.Max(2.6f, 4.4f - cLv * 0.32f);
            }
        }
        for (int i = _comets.Count - 1; i >= 0; i--)
        {
            var c = _comets[i]; c.Timer -= dt;
            float p = Math.Clamp(1f - c.Timer / c.MaxTimer, 0f, 1f);
            c.Pos = c.Target + new Vector2((1f - p) * 160f, -(1f - p) * 280f);
            if (c.Timer <= 0f)
            {
                _audio.Boom(); _shake = Math.Max(_shake, 6f);
                _rings.Add(new RingFx { Pos = c.Target, Radius = c.Radius, Life = 0.36f, MaxLife = 0.36f, Col = Color.FromHtml("#FF6B1A") });
                foreach (var e in _enemies) if (!e.Dead && e.Pos.DistanceTo(c.Target) <= c.Radius + e.Size * 0.4f) DamageEnemy(e, RollDmg(c.DmgMult), Vector2.Zero);
                _fHazards.Add(new FriendlyHazard { Pos = c.Target, Radius = c.Radius * 0.72f, Life = 3.4f, TickCd = 0.2f, DmgMult = c.DmgMult * 0.25f });
                _comets.RemoveAt(i);
            }
        }

        // Summon allies
        int sLv = Perks.GetValueOrDefault("summon");
        if (sLv > 0)
        {
            bool evo = sLv >= 6;
            int max = evo ? 5 : Math.Min(4, 1 + (sLv + 1) / 2);
            _summonCd -= dt;
            if (_summonCd <= 0f && _allies.Count < max)
            {
                _allies.Add(new Ally { Pos = _heroPos + Vector2.FromAngle((float)(_rng.NextDouble() * MathF.Tau)) * 34f, Life = evo ? 20f : 14f, MaxLife = evo ? 20f : 14f, DmgMult = evo ? 1.5f : 0.7f + sLv * 0.16f, Elite = evo });
                _audio.Summon(); _summonCd = evo ? 2.4f : Math.Max(3.2f, 5.8f - sLv * 0.45f);
            }
        }
        for (int i = _allies.Count - 1; i >= 0; i--)
        {
            var al = _allies[i]; al.Life -= dt; al.AtkCd = Math.Max(0f, al.AtkCd - dt);
            if (al.Life <= 0f) { _allies.RemoveAt(i); continue; }
            var best = _enemies.Where(e => !e.Dead).OrderBy(e => e.Pos.DistanceTo(al.Pos)).FirstOrDefault();
            if (best != null && best.Pos.DistanceTo(al.Pos) < 360f)
            {
                float d = best.Pos.DistanceTo(al.Pos);
                if (d > 24f) al.Pos += (best.Pos - al.Pos).Normalized() * 165f * dt;
                else if (al.AtkCd <= 0f) { DamageEnemy(best, ((int)(_stats.Dmg * al.DmgMult), false), Vector2.Zero); al.AtkCd = al.Elite ? 0.5f : 0.72f; }
            }
            else al.Pos = al.Pos.Lerp(_heroPos, dt * 2.4f);
        }

        // Frost nova
        int fLv = Perks.GetValueOrDefault("frost_nova");
        if (fLv > 0)
        {
            bool evo = fLv >= 6;
            _frostCd -= dt;
            if (_frostCd <= 0f)
            {
                float rad = evo ? 210f : 125f + fLv * 18f;
                _rings.Add(new RingFx { Pos = _heroPos, Radius = rad, Life = 0.42f, MaxLife = 0.42f, Col = Color.FromHtml("#7DD3FC") });
                _audio.Freeze();
                foreach (var e in _enemies)
                    if (!e.Dead && e.Pos.DistanceTo(_heroPos) <= rad + e.Size * 0.4f)
                    { e.FreezeTimer = Math.Max(e.FreezeTimer, evo ? 2.4f : 1.5f); DamageEnemy(e, ((int)(_stats.Dmg * (evo ? 2f : 0.9f + fLv * 0.22f)), false), Vector2.Zero); }
                if (evo)
                    for (int s = 0; s < 10; s++)
                    { float a = s * MathF.Tau / 10f; _projs.Add(new Proj { Pos = _heroPos, Vel = Vector2.FromAngle(a) * 380f, Ang = a, DmgMult = 1.35f, Life = 0.85f, Pierce = 3, Col = Color.FromHtml("#7DD3FC") }); }
                _frostCd = evo ? 2.6f : Math.Max(3.2f, 5.2f - fLv * 0.35f);
            }
        }

        // TNT barrage
        int tLv = Perks.GetValueOrDefault("tnt_barrage");
        if (tLv > 0)
        {
            bool evo = tLv >= 6;
            _tntCd -= dt;
            if (_tntCd <= 0f)
            {
                int cnt = evo ? 3 : 1 + (tLv - 1) / 3;
                var tar = FindNearest(300f);
                for (int i = 0; i < cnt; i++)
                {
                    Vector2 tx = tar?.Pos ?? _heroPos;
                    tx += new Vector2(_rng.Next(-50, 50), _rng.Next(-50, 50));
                    _tnts.Add(new ThrownTnt { Start = _heroPos, Target = tx, Pos = _heroPos, Timer = 0.72f + i * 0.14f, MaxTimer = 0.72f + i * 0.14f, Radius = evo ? 135f : 92f + tLv * 8f, DmgMult = evo ? 3.2f : 1.9f + tLv * 0.35f });
                }
                _tntCd = evo ? 2.4f : Math.Max(2.9f, 4.8f - tLv * 0.32f);
            }
        }
        for (int i = _tnts.Count - 1; i >= 0; i--)
        {
            var tb = _tnts[i]; tb.Timer -= dt;
            float p = Math.Clamp(1f - tb.Timer / tb.MaxTimer, 0f, 1f);
            tb.Pos = tb.Start.Lerp(tb.Target, p) + new Vector2(0, -MathF.Sin(p * MathF.PI) * 70f);
            if (tb.Timer <= 0f)
            {
                _audio.Boom(); _shake = Math.Max(_shake, 7f);
                _rings.Add(new RingFx { Pos = tb.Target, Radius = tb.Radius, Life = 0.35f, MaxLife = 0.35f, Col = Color.FromHtml("#FF5252") });
                foreach (var e in _enemies) if (!e.Dead && e.Pos.DistanceTo(tb.Target) <= tb.Radius + e.Size * 0.4f) DamageEnemy(e, RollDmg(tb.DmgMult), Vector2.Zero);
                _tnts.RemoveAt(i);
            }
        }

        UpdateDynamicAbilities(dt);
    }

    private void ApplyStatus(Enemy e, StatusKind status, Vector2 fromPos)
    {
        if (e.Dead || status == StatusKind.None) return;
        switch (status)
        {
            case StatusKind.Slow: e.SlowTimer = MathF.Max(e.SlowTimer, 2.2f); break;
            case StatusKind.Freeze: e.FreezeTimer = MathF.Max(e.FreezeTimer, 1.5f); break;
            case StatusKind.Stun: e.StunTimer = MathF.Max(e.StunTimer, e.BossKind != null ? 0.35f : 0.75f); break;
            case StatusKind.Burn: e.BurnTimer = MathF.Max(e.BurnTimer, 3.0f); break;
            case StatusKind.Poison: e.PoisonTimer = MathF.Max(e.PoisonTimer, 3.6f); break;
            case StatusKind.Push:
                Vector2 outDir = e.Pos - fromPos;
                if (outDir.LengthSquared() > 0.01f) e.Knock += outDir.Normalized() * 210f * e.KbResist;
                break;
            case StatusKind.Pull:
                Vector2 inDir = fromPos - e.Pos;
                if (inDir.LengthSquared() > 0.01f) e.Pos += inDir.Normalized() * MathF.Min(inDir.Length(), 42f) * MathF.Max(0.25f, e.KbResist);
                break;
        }
    }

    private void FireCactusThorns()
    {
        int lv = Perks.GetValueOrDefault("cactus_thorns");
        if (lv <= 0) return;
        int cnt = 8 + lv * 2;
        for (int i = 0; i < cnt; i++)
        {
            float a = i * MathF.Tau / cnt;
            _projs.Add(new Proj
            {
                Pos = _heroPos,
                Vel = Vector2.FromAngle(a) * 340f,
                Ang = a,
                DmgMult = 0.95f + (lv - 1) * 0.24f,
                Life = 0.75f,
                Pierce = 1,
                Col = Color.FromHtml("#4ADE80"),
                Status = StatusKind.Push,
            });
        }
        _audio.Bow();
    }

    private void UpdateDynamicAbilities(float dt)
    {
        float cdrMult = Math.Max(0.45f, 1f - Perks.GetValueOrDefault("crystal_echo") * 0.08f);
        float furyRate = _furyTimer > 0f ? 1.35f : 1f;

        // Passive HP regeneration (regen_spores)
        int regLv = Perks.GetValueOrDefault("regen_spores");
        if (regLv > 0 && _hp > 0f && _hp < _maxHp)
        {
            _regenAcc += dt;
            if (_regenAcc >= 1.0f)
            {
                _regenAcc -= 1.0f;
                float heal = _maxHp * (0.015f + regLv * 0.006f);
                _hp = MathF.Min(_maxHp, _hp + heal);
                AddFloater(_heroPos + new Vector2(0, -24), $"+{(int)MathF.Ceiling(heal)}", Color.FromHtml("#4ADE80"));
            }
        }

        // Orbit hit cooldown decay
        if (_orbitHitCds.Count > 0)
        {
            foreach (var k in _orbitHitCds.Keys.ToList())
            {
                float v = _orbitHitCds[k] - dt;
                if (v <= 0f) _orbitHitCds.Remove(k);
                else _orbitHitCds[k] = v;
            }
        }

        foreach (var (id, lv) in Perks)
        {
            if (lv <= 0) continue;
            var perk = Array.Find(GameConfig.Perks, p => p.Id == id);
            var spec = perk?.Spec;
            if (spec == null || spec.Archetype is AbilityArchetype.Legacy or AbilityArchetype.ReactiveProc or AbilityArchetype.TacticalPassive)
                continue;

            var pCol = Color.FromHtml(spec.PrimaryHex);
            var aCol = Color.FromHtml(spec.AccentHex);
            float dmgMult = spec.BaseDmg + (lv - 1) * spec.DmgStep;
            int cnt = spec.BaseCount + (spec.CountPer2Lv > 0 ? ((lv - 1) / 2) * spec.CountPer2Lv : 0);

            if (spec.Archetype == AbilityArchetype.OrbitRing)
            {
                float rad = spec.RangeOrRad + lv * 4f;
                float baseAng = _t * 3.1f + (id.Length * 0.7f);
                for (int i = 0; i < cnt; i++)
                {
                    float a = baseAng + i * MathF.Tau / cnt;
                    Vector2 op = _heroPos + Vector2.FromAngle(a) * rad;
                    if (lv >= 3 || id == "crystal_orbs") _eProjs.RemoveAll(ep => ep.Pos.DistanceTo(op) < 22f);
                    foreach (var e in _enemies)
                    {
                        if (e.Dead || e.Pos.DistanceTo(op) > e.Size * 0.5f + 16f) continue;
                        string key = $"{id}_{e.GetHashCode()}";
                        if (_orbitHitCds.ContainsKey(key)) continue;
                        DamageEnemy(e, RollDmg(dmgMult), Vector2.FromAngle(a) * 65f);
                        ApplyStatus(e, spec.Status, _heroPos);
                        _orbitHitCds[key] = 0.36f;
                    }
                }
                continue;
            }

            float cdLeft = _skillCds.GetValueOrDefault(id, 0.25f) - dt * furyRate;
            if (cdLeft > 0f) { _skillCds[id] = cdLeft; continue; }

            float nextCd = Math.Max(0.32f, (spec.BaseCd - (lv - 1) * spec.CdStep) * cdrMult);
            _skillCds[id] = nextCd;

            switch (spec.Archetype)
            {
                case AbilityArchetype.ProjectileVolley:
                {
                    var tar = FindNearest(spec.RangeOrRad);
                    if (tar == null) { _skillCds[id] = 0.15f; break; }
                    float baseAng = (tar.Pos - _heroPos).Angle();
                    for (int i = 0; i < cnt; i++)
                    {
                        float a = baseAng + (i - (cnt - 1) / 2f) * 0.16f;
                        _projs.Add(new Proj
                        {
                            Pos = _heroPos,
                            Vel = Vector2.FromAngle(a) * 430f,
                            Ang = a,
                            DmgMult = dmgMult,
                            Life = 1.45f,
                            Pierce = spec.Pierce,
                            Col = pCol,
                            Big = spec.Pierce >= 3,
                            Homing = id == "shulker_bolts",
                            Status = spec.Status,
                        });
                    }
                    _audio.Bow();
                    break;
                }
                case AbilityArchetype.BoomerangArc:
                {
                    var tar = FindNearest(spec.RangeOrRad + 120f);
                    float baseAng = tar != null ? (tar.Pos - _heroPos).Angle() : _heroFacing.Angle();
                    for (int i = 0; i < cnt; i++)
                    {
                        float a = baseAng + (i - (cnt - 1) / 2f) * 0.36f;
                        _boomerangs.Add(new Boomerang
                        {
                            Pos = _heroPos,
                            Dir = Vector2.FromAngle(a),
                            Speed = 370f,
                            Timer = 0.58f,
                            MaxTimer = 0.58f,
                            DmgMult = dmgMult,
                            Col = pCol,
                            Accent = aCol,
                            Status = spec.Status,
                        });
                    }
                    _audio.Swing();
                    break;
                }
                case AbilityArchetype.SkyStrike:
                {
                    var alive = _enemies.Where(e => !e.Dead).ToList();
                    if (alive.Count == 0) { _skillCds[id] = 0.2f; break; }
                    int hits = Math.Min(cnt, alive.Count);
                    for (int i = 0; i < hits; i++)
                    {
                        var tgt = alive[_rng.Next(alive.Count)];
                        Vector2 pos = tgt.Pos;
                        _lightnings.Add(new LightningFx { Pos = pos, Life = 0.32f, Col = pCol });
                        _rings.Add(new RingFx { Pos = pos, Radius = spec.RangeOrRad, Life = 0.34f, MaxLife = 0.34f, Col = aCol });
                        foreach (var e in _enemies)
                            if (!e.Dead && e.Pos.DistanceTo(pos) <= spec.RangeOrRad + e.Size * 0.4f)
                            {
                                DamageEnemy(e, RollDmg(dmgMult), Vector2.Zero);
                                ApplyStatus(e, spec.Status, pos);
                            }
                        if (id == "gold_anvil")
                            _drops.Add(new Drop { Kind = "emerald", Pos = pos, Val = Math.Max(2, (int)MathF.Round(4f * _stage.RewardScale)) });
                    }
                    _audio.Boom();
                    break;
                }
                case AbilityArchetype.PulseNova:
                {
                    float rad = spec.RangeOrRad + lv * 10f;
                    _rings.Add(new RingFx { Pos = _heroPos, Radius = rad, Life = 0.40f, MaxLife = 0.40f, Col = pCol });
                    foreach (var e in _enemies)
                        if (!e.Dead && e.Pos.DistanceTo(_heroPos) <= rad + e.Size * 0.4f)
                        {
                            DamageEnemy(e, RollDmg(dmgMult), Vector2.Zero);
                            ApplyStatus(e, spec.Status, _heroPos);
                        }
                    _audio.Freeze();
                    break;
                }
                case AbilityArchetype.GroundZone:
                {
                    var tar = FindNearest(320f);
                    Vector2 pos = tar?.Pos ?? _heroPos + _heroFacing * 80f;
                    _fHazards.Add(new FriendlyHazard
                    {
                        Pos = pos,
                        Radius = spec.RangeOrRad + lv * 6f,
                        Life = 3.8f + lv * 0.35f,
                        TickCd = 0.1f,
                        DmgMult = dmgMult,
                        Col = new Color(pCol.R, pCol.G, pCol.B, 0.36f),
                        Status = spec.Status,
                    });
                    _rings.Add(new RingFx { Pos = pos, Radius = spec.RangeOrRad, Life = 0.3f, MaxLife = 0.3f, Col = aCol });
                    break;
                }
                case AbilityArchetype.ChainArc:
                {
                    var first = FindNearest(spec.RangeOrRad + 80f);
                    if (first == null) { _skillCds[id] = 0.2f; break; }
                    var chain = new ChainFx { Life = 0.26f, MaxLife = 0.26f, Col = pCol };
                    chain.Points.Add(_heroPos);
                    var visited = new HashSet<Enemy>();
                    var cur = first;
                    int maxJumps = cnt + 1;
                    for (int j = 0; j < maxJumps && cur != null; j++)
                    {
                        visited.Add(cur);
                        chain.Points.Add(cur.Pos);
                        DamageEnemy(cur, RollDmg(dmgMult), Vector2.Zero);
                        ApplyStatus(cur, spec.Status, _heroPos);
                        cur = _enemies.Where(e => !e.Dead && !visited.Contains(e) && e.Pos.DistanceTo(cur.Pos) < spec.RangeOrRad)
                            .OrderBy(e => e.Pos.DistanceTo(cur.Pos)).FirstOrDefault();
                    }
                    _chains.Add(chain);
                    _audio.Crit();
                    break;
                }
                case AbilityArchetype.TurretTotem:
                {
                    int maxTurrets = 1 + lv / 3;
                    if (_turrets.Count(t => t.SkillId == id) >= maxTurrets) break;
                    Vector2 pos = _heroPos + Vector2.FromAngle((float)(_rng.NextDouble() * MathF.Tau)) * 46f;
                    _turrets.Add(new Turret
                    {
                        Pos = pos,
                        Life = 13f + lv * 1.2f,
                        MaxLife = 13f + lv * 1.2f,
                        FireCd = 0.4f,
                        Range = spec.RangeOrRad,
                        DmgMult = dmgMult,
                        Col = pCol,
                        Accent = aCol,
                        Status = spec.Status,
                        SkillId = id,
                    });
                    _audio.Summon();
                    break;
                }
                case AbilityArchetype.CompanionSummon:
                {
                    int maxAl = Math.Min(6, cnt + 1);
                    if (_allies.Count >= maxAl + 3) break;
                    _allies.Add(new Ally
                    {
                        Pos = _heroPos + Vector2.FromAngle((float)(_rng.NextDouble() * MathF.Tau)) * 36f,
                        Life = 15f + lv * 1.5f,
                        MaxLife = 15f + lv * 1.5f,
                        DmgMult = dmgMult,
                        Elite = lv >= 4,
                        Tint = pCol,
                    });
                    _audio.Summon();
                    break;
                }
                case AbilityArchetype.BeamSweep:
                {
                    var tar = FindNearest(spec.RangeOrRad);
                    float ang = tar != null ? (tar.Pos - _heroPos).Angle() : _heroFacing.Angle();
                    Vector2 start = _heroPos;
                    Vector2 end = _heroPos + Vector2.FromAngle(ang) * spec.RangeOrRad;
                    float width = 28f + lv * 4f;
                    _beams.Add(new BeamFx { Start = start, End = end, Life = 0.28f, MaxLife = 0.28f, Width = width, Col = pCol, Accent = aCol });
                    Vector2 ab = end - start;
                    float abLenSq = Math.Max(1f, ab.LengthSquared());
                    foreach (var e in _enemies)
                    {
                        if (e.Dead) continue;
                        float t = Math.Clamp((e.Pos - start).Dot(ab) / abLenSq, 0f, 1f);
                        Vector2 closest = start + ab * t;
                        if (e.Pos.DistanceTo(closest) <= width * 0.5f + e.Size * 0.45f)
                        {
                            DamageEnemy(e, RollDmg(dmgMult), Vector2.FromAngle(ang) * 90f);
                            ApplyStatus(e, spec.Status, start);
                        }
                    }
                    _audio.Crit();
                    break;
                }
            }
        }

        // Update Boomerangs
        for (int i = _boomerangs.Count - 1; i >= 0; i--)
        {
            var bm = _boomerangs[i];
            if (!bm.Returning)
            {
                bm.Timer -= dt;
                bm.Pos += bm.Dir * bm.Speed * dt;
                if (bm.Timer <= 0f) { bm.Returning = true; bm.Hits.Clear(); }
            }
            else
            {
                Vector2 toHero = _heroPos - bm.Pos;
                float dist = toHero.Length();
                if (dist < 26f) { _boomerangs.RemoveAt(i); continue; }
                bm.Pos += (toHero / dist) * (bm.Speed * 1.18f) * dt;
            }
            foreach (var e in _enemies)
            {
                if (e.Dead || bm.Hits.Contains(e)) continue;
                if (e.Pos.DistanceTo(bm.Pos) <= e.Size * 0.5f + 16f)
                {
                    bm.Hits.Add(e);
                    DamageEnemy(e, RollDmg(bm.DmgMult), bm.Dir * 85f);
                    ApplyStatus(e, bm.Status, bm.Pos);
                }
            }
        }

        // Update Turrets
        for (int i = _turrets.Count - 1; i >= 0; i--)
        {
            var tr = _turrets[i];
            tr.Life -= dt;
            if (tr.Life <= 0f) { _turrets.RemoveAt(i); continue; }
            tr.FireCd -= dt;
            if (tr.FireCd <= 0f)
            {
                var best = _enemies.Where(e => !e.Dead && e.Pos.DistanceTo(tr.Pos) <= tr.Range)
                    .OrderBy(e => e.Pos.DistanceTo(tr.Pos)).FirstOrDefault();
                if (best != null)
                {
                    float a = (best.Pos - tr.Pos).Angle();
                    _projs.Add(new Proj
                    {
                        Pos = tr.Pos,
                        Vel = Vector2.FromAngle(a) * 390f,
                        Ang = a,
                        DmgMult = tr.DmgMult,
                        Life = 1.2f,
                        Pierce = tr.SkillId is "echo_turret" or "end_crystal" ? 2 : 1,
                        Col = tr.Accent,
                        Status = tr.Status,
                    });
                    tr.FireCd = 0.85f;
                }
                else tr.FireCd = 0.25f;
            }
        }
    }

    private void UpdateEvents(float dt)
    {
        _eventCd -= dt;
        if (_eventCd <= 0f && _events.Count < 3)
        {
            string[] kinds = { "tnt", "gold_vein", "magnet_star" };
            Vector2 pos = _heroPos + Vector2.FromAngle((float)(_rng.NextDouble() * MathF.Tau)) * (185f + _rng.Next(0, 145));
            pos.X = Math.Clamp(pos.X, -ArenaHalf + 60f, ArenaHalf - 60f);
            pos.Y = Math.Clamp(pos.Y, -ArenaHalf + 60f, ArenaHalf - 60f);
            _events.Add(new MapEvent { Kind = kinds[_rng.Next(kinds.Length)], Pos = pos });
            _eventCd = 22f + _rng.Next(0, 8);
        }
        for (int i = _events.Count - 1; i >= 0; i--)
        {
            var ev = _events[i]; ev.Life -= dt;
            if (ev.Life <= 0f) { _events.RemoveAt(i); continue; }
            float d = ev.Pos.DistanceTo(_heroPos);
            if (ev.Kind == "tnt")
            {
                if (d < 52f && ev.Fuse < 0f) { ev.Fuse = 0.65f; AddFloater(ev.Pos + new Vector2(0, -24), "БАБАХ!", Color.FromHtml("#FF6B6B")); }
                if (ev.Fuse >= 0f)
                {
                    ev.Fuse -= dt;
                    if (ev.Fuse <= 0f)
                    {
                        _audio.Boom(); _shake = 10f;
                        _rings.Add(new RingFx { Pos = ev.Pos, Radius = 170f, Life = 0.4f, MaxLife = 0.4f, Col = Color.FromHtml("#FF6B1A") });
                        foreach (var e in _enemies) if (!e.Dead && e.Pos.DistanceTo(ev.Pos) <= 180f) DamageEnemy(e, ((int)(_stats.Dmg * 4.8f), true), Vector2.Zero);
                        _events.RemoveAt(i);
                    }
                }
            }
            else if (d < 38f)
            {
                if (ev.Kind == "gold_vein")
                {
                    int em = (int)MathF.Round(18f * _stage.RewardScale * _stats.EmeraldMult * _diff.RewardMult);
                    int ore = (int)MathF.Round(8f * _stats.OreBonus * _stage.RewardScale * _diff.RewardMult);
                    _lootEm += em; _lootOre += ore; _audio.Emerald();
                    AddFloater(ev.Pos, $"+{em} изумр. +{ore} руда", Color.FromHtml("#FFE14D"));
                }
                else { _globalMagnet = 2.8f; _audio.Legendary(); AddFloater(ev.Pos, "МАГНИТ!", Color.FromHtml("#5CEEFF")); }
                _events.RemoveAt(i);
            }
        }
    }

    private void UpdateEnemies(float dt)
    {
        for (int i = _enemies.Count - 1; i >= 0; i--)
        {
            var e = _enemies[i];
            if (e.Dead) { _enemies.RemoveAt(i); continue; }
            e.HitFlash = Math.Max(0f, e.HitFlash - dt); e.PickCd = Math.Max(0f, e.PickCd - dt);
            if (e.SlowTimer > 0f) e.SlowTimer -= dt;
            if (e.BurnTimer > 0f || e.PoisonTimer > 0f)
            {
                if (e.BurnTimer > 0f) e.BurnTimer -= dt;
                if (e.PoisonTimer > 0f) e.PoisonTimer -= dt;
                e.DotTickCd -= dt;
                if (e.DotTickCd <= 0f)
                {
                    e.DotTickCd = 0.5f;
                    int dot = Math.Max(1, (int)MathF.Round(_stats.Dmg * 0.28f));
                    DamageEnemy(e, (dot, false), Vector2.Zero);
                    if (e.Dead) { _enemies.RemoveAt(i); continue; }
                }
            }
            if (e.StunTimer > 0f) { e.StunTimer -= dt; continue; }
            if (e.FreezeTimer > 0f) { e.FreezeTimer -= dt; continue; }
            e.Phase += dt * 7f;
            Vector2 toHero = _heroPos - e.Pos;
            float dist = toHero.Length();
            Vector2 dir = dist > 0.01f ? toHero / dist : Vector2.Right;

            if (e.EliteAffix == "fire") { e.TrailCd -= dt; if (e.TrailCd <= 0f) { _hazards.Add(new Hazard { Pos = e.Pos, Radius = 26f, Life = 3f, TickCd = 0.4f, Dmg = (int)(e.Dmg * 0.6f), Col = new Color(1f, 0.42f, 0.1f, 0.42f) }); e.TrailCd = 0.85f; } }
            if (e.Type == "enderman") { e.TpCd -= dt; if (e.TpCd <= 0f && dist > 90f) { e.Pos = _heroPos + Vector2.FromAngle((float)(_rng.NextDouble() * MathF.Tau)) * 95f; e.TpCd = 3.8f; } }
            if (e.Witch) { e.FlaskCd -= dt; if (e.FlaskCd <= 0f && dist < 300f) { _hazards.Add(new Hazard { Pos = _heroPos, Radius = 44f, Life = 4.5f, TickCd = 0.45f, Dmg = (int)(e.Dmg * 0.72f), Col = new Color(0.29f, 0.87f, 0.5f, 0.42f) }); e.FlaskCd = 4.2f; } }

            if (e.Creeper && dist < 60f && e.Fuse < 0f) e.Fuse = 0.75f;
            if (e.Creeper && e.Fuse >= 0f)
            {
                e.Fuse -= dt;
                if (e.Fuse <= 0f) { _audio.Boom(); if (dist < 92f) HurtHero(e.Dmg); e.Dead = true; _enemies.RemoveAt(i); continue; }
            }
            else if (dist > ((e.Ranged || e.Witch) ? 175f : 18f)) e.Pos += dir * (e.Speed * (e.SlowTimer > 0f ? 0.55f : 1f)) * dt;

            e.Pos += e.Knock * dt; e.Knock *= MathF.Pow(0.05f, dt);

            if (e.Ranged)
            {
                if (e.AimTimer >= 0f)
                {
                    e.AimTimer -= dt;
                    if (e.AimTimer <= 0f)
                    {
                        Color pCol = e.Type switch
                        {
                            "frost_skeleton" => Color.FromHtml("#38BDF8"),
                            "guardian" or "elder_guardian" => Color.FromHtml("#22D3EE"),
                            "drowned" => Color.FromHtml("#2DD4BF"),
                            "evoker" or "arch_evoker" => Color.FromHtml("#A855F7"),
                            "shulker" => Color.FromHtml("#E879F9"),
                            _ => Color.FromHtml("#FF9F1C"),
                        };
                        _eProjs.Add(new EProj { Pos = e.Pos, Vel = Vector2.FromAngle(e.AimAng) * 235f, Dmg = (int)(e.Dmg * 0.85f), Life = 2.5f, Col = pCol });
                        e.ShootCd = 2.4f;
                    }
                }
                else { e.ShootCd -= dt; if (e.ShootCd <= 0f && dist < 350f) { e.AimTimer = 0.45f; e.AimAng = dir.Angle(); } }
            }
            if (e.BossKind != null)
            {
                float cs = e.Enraged ? 0.72f : 1f;
                e.SlamCd -= dt;
                if (e.SlamCd <= 0f && dist < 320f) { _telegraphs.Add(new Telegraph { Pos = _heroPos, Radius = e.BossKind == "boss" ? 80f : 60f, Timer = 0.88f, MaxTimer = 0.88f, Dmg = (int)(e.Dmg * 1.15f) }); e.SlamCd = 3.6f * cs; }
                e.BurstCd -= dt;
                if (e.BurstCd <= 0f) { int cnt = e.BossKind == "boss" ? (e.Enraged ? 14 : 10) : 6; for (int b = 0; b < cnt; b++) _eProjs.Add(new EProj { Pos = e.Pos, Vel = Vector2.FromAngle(b * MathF.Tau / cnt + _t * 0.4f) * 165f, Dmg = (int)(e.Dmg * 0.7f), Life = 3f, Col = Color.FromHtml("#FF5722") }); e.BurstCd = 3.4f * cs; }
                if (e.Enraged) { e.ChargeCd -= dt; if (e.ChargeCd <= 0f) { _charges.Add(new ChargeLane { Boss = e, Pos = e.Pos, Ang = dir.Angle(), Len = 240f, Timer = 0.72f, MaxTimer = 0.72f }); e.ChargeCd = 4.6f; } }
            }
            if (!e.Creeper && dist < e.Size * 0.4f + 13f) { if (e.EliteAffix == "frost") _slowTimer = 1.6f; HurtHero(e.Dmg); }
        }
    }

    private void HurtHero(int raw)
    {
        if (_invuln > 0f || GodMode) return;
        int agilLv = Perks.GetValueOrDefault("wild_agility");
        if (agilLv > 0 && _rng.Next(100) < agilLv * 5)
        {
            _invuln = 0.25f;
            AddFloater(_heroPos + new Vector2(0, -26), "УВОРОТ!", Color.FromHtml("#A3E635"));
            return;
        }
        if (_shieldCharges > 0)
        {
            _shieldCharges--; _shieldRegenCd = 0f; _invuln = 0.55f; _audio.ShieldBreak();
            float rad = Perks.GetValueOrDefault("shield") >= 6 ? 150f : 95f;
            _rings.Add(new RingFx { Pos = _heroPos, Radius = rad, Life = 0.3f, MaxLife = 0.3f, Col = Color.FromHtml("#38BDF8") });
            AddFloater(_heroPos + new Vector2(0, -28), "БЛОК!", Color.FromHtml("#38BDF8"));
            foreach (var e in _enemies) if (!e.Dead && e.Pos.DistanceTo(_heroPos) <= rad) DamageEnemy(e, ((int)_stats.Dmg, false), (e.Pos - _heroPos).Normalized() * 180f);
            return;
        }
        float extraArmor = Perks.GetValueOrDefault("cactus_thorns") * 3f + Perks.GetValueOrDefault("totem_ward") * 4f + Perks.GetValueOrDefault("basalt_armor") * 5f;
        int dmg = Math.Max(2, (int)MathF.Round(raw - (_stats.Armor + extraArmor) * 0.5f));
        _hp -= dmg; _invuln = 0.34f; _hitFlash = 0.16f; _shake = 5f; _audio.Hurt();
        FireCactusThorns();
        AddFloater(_heroPos + new Vector2(0, -24), $"-{dmg}", Color.FromHtml("#FF6B6B"));
        if (_hp <= 0f)
        {
            if (!_totemUsed && Perks.GetValueOrDefault("totem_ward") > 0)
            {
                _totemUsed = true;
                _hp = _maxHp * 0.55f;
                _invuln = 2.5f;
                _shake = 9f;
                _audio.Legendary();
                _rings.Add(new RingFx { Pos = _heroPos, Radius = 190f, Life = 0.5f, MaxLife = 0.5f, Col = Color.FromHtml("#FFD43B") });
                ShowBanner("✨ ТОТЕМ БЕССМЕРТИЯ СПАС ТЕБЯ!", 2.6f);
                foreach (var e in _enemies) if (!e.Dead && e.Pos.DistanceTo(_heroPos) <= 190f) ApplyStatus(e, StatusKind.Push, _heroPos);
                return;
            }
            _hp = 0f;
            FinishRun(false, false);
        }
    }

    private void UpdateProjectiles(float dt)
    {
        for (int i = _projs.Count - 1; i >= 0; i--)
        {
            var p = _projs[i]; p.Life -= dt;
            if (p.Homing)
            {
                var best = _enemies.Where(e => !e.Dead && e.Pos.DistanceTo(p.Pos) < 280f).OrderBy(e => e.Pos.DistanceTo(p.Pos)).FirstOrDefault();
                if (best != null)
                {
                    float spd = p.Vel.Length();
                    p.Vel = p.Vel.Lerp((best.Pos - p.Pos).Normalized() * spd, Math.Min(1f, dt * 6f));
                }
            }
            p.Pos += p.Vel * dt;
            if (p.Life <= 0f) { _projs.RemoveAt(i); continue; }
            foreach (var e in _enemies)
            {
                if (e.Dead || (p.Hits != null && p.Hits.Contains(e))) continue;
                if (e.Pos.DistanceTo(p.Pos) < e.Size * 0.48f + (p.Big ? 16f : 8f))
                {
                    DamageEnemy(e, RollDmg(p.DmgMult), p.Vel * 0.12f);
                    ApplyStatus(e, p.Status, p.Pos);
                    if (p.Pierce > 0) { p.Pierce--; p.Hits ??= new HashSet<Enemy>(); p.Hits.Add(e); }
                    else { _projs.RemoveAt(i); break; }
                }
            }
        }
        for (int i = _eProjs.Count - 1; i >= 0; i--)
        {
            var p = _eProjs[i]; p.Life -= dt; p.Pos += p.Vel * dt;
            if (p.Life <= 0f) { _eProjs.RemoveAt(i); continue; }
            if (p.Pos.DistanceTo(_heroPos) < 15f) { HurtHero(p.Dmg); _eProjs.RemoveAt(i); }
        }
    }

    private void UpdateHazards(float dt)
    {
        for (int i = _hazards.Count - 1; i >= 0; i--)
        {
            var h = _hazards[i]; h.Life -= dt; h.TickCd -= dt;
            if (h.Life <= 0f) { _hazards.RemoveAt(i); continue; }
            if (h.TickCd <= 0f && _heroPos.DistanceTo(h.Pos) <= h.Radius) { HurtHero(h.Dmg); h.TickCd = 0.65f; }
        }
        for (int i = _fHazards.Count - 1; i >= 0; i--)
        {
            var h = _fHazards[i]; h.Life -= dt; h.TickCd -= dt;
            if (h.Life <= 0f) { _fHazards.RemoveAt(i); continue; }
            if (h.TickCd <= 0f)
            {
                foreach (var e in _enemies)
                    if (!e.Dead && e.Pos.DistanceTo(h.Pos) <= h.Radius)
                    {
                        DamageEnemy(e, ((int)(_stats.Dmg * h.DmgMult), false), Vector2.Zero);
                        ApplyStatus(e, h.Status, h.Pos);
                    }
                h.TickCd = 0.5f;
            }
        }
        for (int i = _charges.Count - 1; i >= 0; i--)
        {
            var cl = _charges[i]; cl.Timer -= dt;
            if (cl.Timer <= 0f)
            {
                if (!cl.Boss.Dead) { Vector2 end = cl.Pos + Vector2.FromAngle(cl.Ang) * cl.Len; end.X = Math.Clamp(end.X, -ArenaHalf + 60f, ArenaHalf - 60f); end.Y = Math.Clamp(end.Y, -ArenaHalf + 60f, ArenaHalf - 60f); cl.Boss.Pos = end; _audio.Boom(); }
                _charges.RemoveAt(i);
            }
        }
    }

    private void UpdateTelegraphs(float dt)
    {
        for (int i = _telegraphs.Count - 1; i >= 0; i--)
        {
            var tg = _telegraphs[i]; tg.Timer -= dt;
            if (tg.Timer <= 0f) { _audio.Boom(); if (_heroPos.DistanceTo(tg.Pos) <= tg.Radius) HurtHero(tg.Dmg); _telegraphs.RemoveAt(i); }
        }
    }

    private void UpdateDrops(float dt)
    {
        float mag = _globalMagnet > 0f ? 2400f : _stats.Magnet + Perks.GetValueOrDefault("magnet") * 50f;
        for (int i = _drops.Count - 1; i >= 0; i--)
        {
            var d = _drops[i]; d.Life -= dt;
            if (d.Life <= 0f) { _drops.RemoveAt(i); continue; }
            float dist = d.Pos.DistanceTo(_heroPos);
            if (dist < mag) d.Pos += (_heroPos - d.Pos).Normalized() * (_globalMagnet > 0f ? 520f : 300f) * dt;
            if (dist < 24f)
            {
                if (d.Kind == "xp")
                {
                    _xp += d.Val * _stats.XpBonus; _audio.Xp();
                    if (_xp >= _xpNeed) { _xp -= _xpNeed; _level++; _xpNeed = MathF.Round(_xpNeed * 1.28f + 10f); _audio.LevelUp(); Paused = true; LevelUpTriggered?.Invoke(GetPerkChoices()); }
                }
                else if (d.Kind == "emerald") { _lootEm += d.Val; _audio.Emerald(); }
                else if (d.Kind == "ore") { _lootOre += d.Val; _audio.Click(); }
                else if (d.Kind == "apple") { _hp = Math.Min(_maxHp, _hp + d.Val); AddFloater(_heroPos + new Vector2(0, -20), $"+{d.Val} ОЗ", Color.FromHtml("#7CFF9B")); }
                else if (d.Kind == "elite_crate")
                {
                    _audio.Legendary(); _hp = Math.Min(_maxHp, _hp + _maxHp * 0.25f);
                    _lootEm += (int)MathF.Round(22f * _stage.RewardScale * _diff.RewardMult);
                    var ch = GetPerkChoices(); if (ch.Count > 0) { ApplyPerk(ch[0].Id); ShowBanner($"Джекпот! +{ch[0].Name}", 2.5f); }
                }
                else if (d.Kind.StartsWith("case_")) { string cid = d.CaseId ?? "wood"; _lootCases[cid] = _lootCases.GetValueOrDefault(cid) + 1; _audio.Chest(); AddFloater(_heroPos + new Vector2(0, -26), "+КЕЙС!", Color.FromHtml("#FFE14D")); }
                _drops.RemoveAt(i);
            }
        }
    }

    private void UpdateFx(float dt)
    {
        for (int i = _afterimages.Count - 1; i >= 0; i--) { var a = _afterimages[i]; a.Life -= dt; if (a.Life <= 0f) _afterimages.RemoveAt(i); else _afterimages[i] = a; }
        for (int i = _slashes.Count - 1; i >= 0; i--) { _slashes[i].Life -= dt; if (_slashes[i].Life <= 0f) _slashes.RemoveAt(i); }
        for (int i = _rings.Count - 1; i >= 0; i--) { _rings[i].Life -= dt; if (_rings[i].Life <= 0f) _rings.RemoveAt(i); }
        for (int i = _lightnings.Count - 1; i >= 0; i--) { _lightnings[i].Life -= dt; if (_lightnings[i].Life <= 0f) _lightnings.RemoveAt(i); }
        for (int i = _beams.Count - 1; i >= 0; i--) { _beams[i].Life -= dt; if (_beams[i].Life <= 0f) _beams.RemoveAt(i); }
        for (int i = _chains.Count - 1; i >= 0; i--) { _chains[i].Life -= dt; if (_chains[i].Life <= 0f) _chains.RemoveAt(i); }
        for (int i = _particles.Count - 1; i >= 0; i--) { var p = _particles[i]; p.Life -= dt; p.Pos += p.Vel * dt; if (p.Life <= 0f) _particles.RemoveAt(i); }
        for (int i = _floaters.Count - 1; i >= 0; i--) { var f = _floaters[i]; f.Life -= dt; f.Pos += new Vector2(0, -38f * dt); if (f.Life <= 0f) _floaters.RemoveAt(i); }
    }

    private void FinishRun(bool victory, bool retreated)
    {
        if (!Running) return;
        Running = false;
        int bonusEm = victory ? (int)MathF.Round(65f * _stage.RewardScale * _stats.EmeraldMult * _diff.RewardMult) : 0;
        var cp = victory ? null : new StageCheckpoint
        {
            Elapsed = MathF.Floor(Elapsed), MiniBoss1Defeated = _mb1Done, MiniBoss2Defeated = _mb2Done,
            Level = _level, Xp = _xp, XpNeed = _xpNeed, Perks = new Dictionary<string, int>(Perks), BonusMaxHp = _bonusMaxHp,
        };
        _store.AddBattleStats(_runKills, _runMiniBosses, _maxComboRun, _runDashes, victory);
        var res = new BattleResult(_stage.Id, victory, retreated, _lootEm + bonusEm, _lootOre, new Dictionary<string, int>(_lootCases), _lootCases.Values.Sum(), victory ? 2 : 0, _runKills, Elapsed, cp, victory ? _store.GetNextStage(_stage.Id) : null);
        _store.ApplyBattleRewards(res);
        Finished?.Invoke(res);
    }

    public override void _Draw()
    {
        if (!Running) return;
        Vector2 cam = _heroPos - Size / 2f + new Vector2((float)(_rng.NextDouble() - 0.5) * _shake, (float)(_rng.NextDouble() - 0.5) * _shake);
        DrawSetTransform(-cam);

        // Biome tiles
        const float ts = 64f;
        float sx = MathF.Floor(cam.X / ts) * ts, sy = MathF.Floor(cam.Y / ts) * ts;
        for (float y = sy; y < cam.Y + Size.Y + ts; y += ts)
            for (float x = sx; x < cam.X + Size.X + ts; x += ts)
            {
                bool outside = MathF.Abs(x) > ArenaHalf || MathF.Abs(y) > ArenaHalf;
                var tex = outside ? PixelArtFactory.Get("water0") : PixelArtFactory.GetBiomeTile(_stage.Biome, Math.Abs(((int)x * 19 ^ (int)y * 37) >> 6) % 4);
                DrawTextureRect(tex, new Rect2(x, y, ts, ts), false);
            }
        DrawRect(new Rect2(-ArenaHalf, -ArenaHalf, ArenaHalf * 2, ArenaHalf * 2), Color.FromHtml("#5E3818"), false, 10f);

        foreach (var h in _hazards) DrawCircle(h.Pos, h.Radius, h.Col);
        foreach (var h in _fHazards) { DrawCircle(h.Pos, h.Radius, h.Col); DrawArc(h.Pos, h.Radius, 0, MathF.Tau, 24, new Color(h.Col.R, h.Col.G, h.Col.B, 0.78f), 2.5f); }
        foreach (var tg in _telegraphs) { DrawCircle(tg.Pos, tg.Radius, new Color(1, 0.25f, 0.2f, 0.25f)); DrawArc(tg.Pos, tg.Radius * (1f - tg.Timer / tg.MaxTimer), 0, MathF.Tau, 24, Color.FromHtml("#FF3B30"), 3f); }
        foreach (var cl in _charges) { Vector2 end = cl.Pos + Vector2.FromAngle(cl.Ang) * cl.Len; DrawLine(cl.Pos, end, new Color(1f, 0.2f, 0.2f, 0.55f), 44f); }
        foreach (var r in _rings) DrawArc(r.Pos, r.Radius * (1f - r.Life / r.MaxLife * 0.2f), 0, MathF.Tau, 28, new Color(r.Col, r.Life / r.MaxLife), 8f);
        foreach (var ev in _events) DrawTextureRect(PixelArtFactory.Get(ev.Kind), new Rect2(ev.Pos - new Vector2(19, 19), new Vector2(38, 38)), false);
        foreach (var d in _drops) { float sz = d.Kind.StartsWith("case_") || d.Kind == "elite_crate" ? 32f : d.Kind == "xp" ? 18f : 24f; DrawTextureRect(PixelArtFactory.Get(d.Kind), new Rect2(d.Pos - new Vector2(sz / 2, sz / 2), new Vector2(sz, sz)), false); }

        var tree = PixelArtFactory.GetTree(_stage.Biome);
        var cob = PixelArtFactory.Get("cobble");
        foreach (var pr in _props)
            if (MathF.Abs(pr.Pos.X - _heroPos.X) < Size.X * 0.72f && MathF.Abs(pr.Pos.Y - _heroPos.Y) < Size.Y * 0.72f)
                DrawTextureRect(pr.IsTree ? tree : cob, pr.IsTree ? new Rect2(pr.Pos - new Vector2(26, 42), new Vector2(52, 62)) : new Rect2(pr.Pos - new Vector2(16, 16), new Vector2(32, 32)), false);

        var font = ThemeDB.FallbackFont;
        foreach (var e in _enemies)
        {
            if (e.AimTimer >= 0f) DrawLine(e.Pos, e.Pos + Vector2.FromAngle(e.AimAng) * 260f, Color.FromHtml("#FF3B30"), 2f);
            if (e.EliteAffix != null) DrawArc(e.Pos, e.Size * 0.56f, 0, MathF.Tau, 20, e.EliteColor, 3f);
            if (e.Enraged) DrawArc(e.Pos, e.Size * 0.58f, 0, MathF.Tau, 20, Color.FromHtml("#FF3232"), 4f);
            string sp = e.Creeper && e.Fuse >= 0f && ((int)(e.Fuse * 14f) % 2 == 0) ? "creeper_flash" : e.Type;
            DrawTextureRect(PixelArtFactory.GetMob(sp), new Rect2(e.Pos - new Vector2(e.Size / 2, e.Size / 2), new Vector2(e.Size, e.Size)), false);
            if (e.FreezeTimer > 0f) DrawRect(new Rect2(e.Pos - new Vector2(e.Size * 0.42f, e.Size * 0.42f), new Vector2(e.Size * 0.84f, e.Size * 0.84f)), new Color(0.5f, 0.83f, 0.99f, 0.52f));
            if (e.BossKind == null && e.Hp < e.MaxHp)
            {
                DrawRect(new Rect2(e.Pos.X - 15, e.Pos.Y - e.Size * 0.6f, 30, 5), Color.FromHtml("#2B1D12"));
                DrawRect(new Rect2(e.Pos.X - 14, e.Pos.Y - e.Size * 0.6f + 1, 28 * Math.Clamp(e.Hp / e.MaxHp, 0f, 1f), 3), Color.FromHtml("#FF4D4D"));
            }
        }

        // Orbiting pickaxes
        int pLv = Perks.GetValueOrDefault("pickaxes");
        if (pLv > 0)
        {
            int cnt = pLv >= 6 ? 6 : Math.Min(5, 1 + (pLv + 1) / 2);
            float rad = pLv >= 6 ? 82f : 66f + pLv * 6f;
            var pTex = PixelArtFactory.Get("pickaxe");
            for (int i = 0; i < cnt; i++)
                DrawTextureRect(pTex, new Rect2(_heroPos + Vector2.FromAngle(_pickAngle + i * MathF.Tau / cnt) * rad - new Vector2(16, 16), new Vector2(32, 32)), false);
        }

        foreach (var al in _allies)
        {
            DrawArc(al.Pos + new Vector2(0, 10), 14f, 0, MathF.Tau, 16, al.Elite ? Color.FromHtml("#FFD43B") : al.Tint == Colors.White ? Color.FromHtml("#38BDF8") : al.Tint, 2f);
            DrawTextureRect(PixelArtFactory.Get("ally_minion"), new Rect2(al.Pos - new Vector2(18, 18), new Vector2(36, 36)), false, al.Tint);
        }
        // New dynamic Turrets
        foreach (var tr in _turrets)
        {
            DrawArc(tr.Pos, 18f, 0, MathF.Tau, 16, tr.Accent, 2f);
            DrawRect(new Rect2(tr.Pos - new Vector2(11, 11), new Vector2(22, 22)), tr.Col);
            DrawRect(new Rect2(tr.Pos - new Vector2(6, 6), new Vector2(12, 12)), tr.Accent);
        }
        // New dynamic OrbitRing abilities
        foreach (var (id, lv) in Perks)
        {
            if (lv <= 0) continue;
            var spec = Array.Find(GameConfig.Perks, p => p.Id == id)?.Spec;
            if (spec == null || spec.Archetype != AbilityArchetype.OrbitRing) continue;
            int cnt = spec.BaseCount + (spec.CountPer2Lv > 0 ? ((lv - 1) / 2) * spec.CountPer2Lv : 0);
            float rad = spec.RangeOrRad + lv * 4f;
            float baseAng = _t * 3.1f + (id.Length * 0.7f);
            var pCol = Color.FromHtml(spec.PrimaryHex);
            var aCol = Color.FromHtml(spec.AccentHex);
            for (int i = 0; i < cnt; i++)
            {
                Vector2 op = _heroPos + Vector2.FromAngle(baseAng + i * MathF.Tau / cnt) * rad;
                DrawCircle(op, 11f, pCol);
                DrawCircle(op, 6f, aCol);
            }
        }
        // New dynamic Boomerangs
        foreach (var bm in _boomerangs)
        {
            DrawArc(bm.Pos, 13f, _t * 14f, _t * 14f + MathF.PI * 1.4f, 12, bm.Col, 6f);
            DrawCircle(bm.Pos, 5f, bm.Accent);
        }
        foreach (var c in _comets)
        {
            DrawArc(c.Target, c.Radius * (1f - c.Timer / c.MaxTimer), 0, MathF.Tau, 20, Color.FromHtml("#FF6B1A"), 2f);
            DrawTextureRect(PixelArtFactory.Get("comet"), new Rect2(c.Pos - new Vector2(20, 20), new Vector2(40, 40)), false);
        }
        foreach (var tb in _tnts) DrawTextureRect(PixelArtFactory.Get("tnt"), new Rect2(tb.Pos - new Vector2(16, 16), new Vector2(32, 32)), false);
        if (_petId != null)
        {
            string ps = _petId == "wolf" ? "pet_wolf" : _petId == "allay" ? "pet_allay" : "pet_golem";
            DrawTextureRect(PixelArtFactory.Get(ps), new Rect2(_petPos - new Vector2(18, 18), new Vector2(36, 36)), false);
        }

        var hTex = PixelArtFactory.GetHero(_weaponTier, _armorTier, _helmetTier, _walkAnim == 0f ? 0 : ((int)_walkAnim % 2) + 1);
        foreach (var im in _afterimages) DrawTextureRect(hTex, new Rect2(im.Pos - new Vector2(24, 26), new Vector2(48, 48)), false, new Color(0.5f, 0.9f, 1f, im.Life * 2f));
        if (_shieldCharges > 0) DrawArc(_heroPos, 32f, 0, MathF.Tau, 24, _shieldCharges >= 2 ? Color.FromHtml("#FFD43B") : Color.FromHtml("#38BDF8"), 3f);
        DrawTextureRect(hTex, new Rect2(_heroPos - new Vector2(24, 27), new Vector2(48, 48)), false, _hitFlash > 0f ? new Color(1f, 0.5f, 0.5f) : Colors.White);

        foreach (var sl in _slashes) DrawArc(sl.Pos, sl.Reach * 0.8f, sl.Ang - sl.Arc, sl.Ang + sl.Arc, 20, new Color(sl.Col, sl.Life / sl.MaxLife), 10f);
        foreach (var ln in _lightnings) DrawLine(ln.Pos + new Vector2(-8, -200), ln.Pos, ln.Col, 6f);
        foreach (var b in _beams)
        {
            float alpha = Math.Clamp(b.Life / b.MaxLife, 0f, 1f);
            DrawLine(b.Start, b.End, new Color(b.Col, alpha * 0.8f), b.Width);
            DrawLine(b.Start, b.End, new Color(b.Accent, alpha), b.Width * 0.42f);
        }
        foreach (var ch in _chains)
        {
            float alpha = Math.Clamp(ch.Life / ch.MaxLife, 0f, 1f);
            for (int i = 0; i < ch.Points.Count - 1; i++)
                DrawLine(ch.Points[i], ch.Points[i + 1], new Color(ch.Col, alpha), 4f);
        }
        foreach (var p in _projs) DrawCircle(p.Pos, p.Big ? 10f : 5f, p.Col);
        foreach (var ep in _eProjs) DrawCircle(ep.Pos, 6f, ep.Col);
        foreach (var p in _particles) DrawRect(new Rect2(p.Pos - new Vector2(p.Size / 2, p.Size / 2), new Vector2(p.Size, p.Size)), p.Col);
        foreach (var f in _floaters) DrawString(font, f.Pos, f.Text, HorizontalAlignment.Center, -1, 14, f.Col);

        DrawSetTransform(Vector2.Zero);
        if (_joyActive)
        {
            DrawArc(_joyOrigin, 46f, 0, MathF.Tau, 24, new Color(1, 1, 1, 0.72f), 3f);
            DrawCircle(_joyOrigin + _joyDir * 40f, 18f, new Color(1, 1, 1, 0.82f));
        }
    }
}
