using System;
using System.Collections.Generic;
using Godot;

namespace CraftBase.Data;

public sealed record RarityDef(
    int Id,
    string Rarity,
    string Name,
    string NameF,
    string Short,
    Color Color,
    Color Frame,
    Color Bg,
    float Mult);

public sealed record PassiveBonus(string Key, int Val, string Label);

public sealed record CaseDef(
    string Id,
    string Name,
    string Icon,
    int Price,
    Color Bg,
    int UnlockBaseLv,
    string? RequireStageCleared,
    float[] Weights,
    int MinOre,
    int MaxOre);

public sealed record DifficultyDef(
    string Id,
    string Label,
    float HpMult,
    float DmgMult,
    float RewardMult);

public sealed record PetDef(
    string Id,
    string Name,
    string Icon,
    int UnlockBaseLv,
    int UnlockCost,
    string Desc,
    int UpBaseEm,
    int UpBaseOre,
    float UpMult);

public sealed record QuestTemplate(
    string Id,
    string Label,
    string Stat,
    int BaseTarget,
    int Step,
    int Em,
    int Ore,
    int Ticket,
    string? CaseId);

public sealed record EvolutionDef(string Id, string Name, string Icon, string Desc);

public sealed record SlotDef(string Id, string Label, string Stat, string StatLabel, int BaseVal);

public sealed record BossDef(
    string Type,
    string Name,
    int Hp,
    int Dmg,
    float Speed,
    float Scale,
    string CaseDrop);

public sealed record PoolSegment(float TimeSec, string[] Mobs);

public sealed record StageDef(
    string Id,
    string Name,
    string Short,
    float Duration,
    int UnlockBaseLv,
    Color Swatch,
    string Desc,
    string Biome,
    float EnemyHpScale,
    float EnemyDmgScale,
    float RewardScale,
    BossDef MiniBoss1,
    BossDef MiniBoss2,
    BossDef Boss,
    PoolSegment[] Pool);

public sealed record BuildingDef(
    string Id,
    string Name,
    string Icon,
    int MaxLv,
    string Desc,
    int BaseEmerald,
    int BaseOre,
    float Mult);

public sealed record HeroUpgradeDef(
    string Id,
    string Name,
    string Icon,
    string Desc,
    int BaseEmerald,
    int BaseOre,
    float Mult);

public sealed record PerkDef(
    string Id,
    string Name,
    string Icon,
    string Desc,
    int MaxLv,
    int MinLevel);

public sealed record MiniGameDef(
    string Id,
    string Name,
    string Icon,
    Color Bg,
    int UnlockBaseLv,
    string Desc);

public static class GameConfig
{
    public static readonly RarityDef[] Rarities =
    {
        new(0, "Обычный", "Деревянный", "Деревянная", "Дерево", Color.FromHtml("#B87E45"), Color.FromHtml("#9AA7B4"), Color.FromHtml("#E6EBF0"), 1.0f),
        new(1, "Необычный", "Каменный", "Каменная", "Камень", Color.FromHtml("#34D399"), Color.FromHtml("#34D399"), Color.FromHtml("#D7FBE8"), 1.55f),
        new(2, "Редкий", "Железный", "Железная", "Железо", Color.FromHtml("#38BDF8"), Color.FromHtml("#38BDF8"), Color.FromHtml("#D8F1FF"), 2.35f),
        new(3, "Эпический", "Золотой", "Золотая", "Золото", Color.FromHtml("#C084FC"), Color.FromHtml("#C084FC"), Color.FromHtml("#F2E5FF"), 3.6f),
        new(4, "Легендарный", "Алмазный", "Алмазная", "Алмаз", Color.FromHtml("#FFD43B"), Color.FromHtml("#FFD43B"), Color.FromHtml("#FFF4C4"), 5.6f),
        new(5, "Мифический", "Незеритовый", "Незеритовая", "Незерит", Color.FromHtml("#FF4D6D"), Color.FromHtml("#FF4D6D"), Color.FromHtml("#FFE0E7"), 8.8f),
    };

    public static string GetTierLabel(int tierIdx, string slot)
    {
        var r = Rarities[Math.Clamp(tierIdx, 0, Rarities.Length - 1)];
        return slot == "armor" ? r.NameF : r.Name;
    }

    public static PassiveBonus? GetPassiveBonus(string slot, int tierIdx)
    {
        if (tierIdx < 3) return null;
        int lvl = tierIdx - 2;
        return slot switch
        {
            "weapon" => new PassiveBonus("lifesteal", lvl * 3, $"+{lvl * 3}% вампиризм"),
            "armor" => new PassiveBonus("emeraldBonus", lvl * 12, $"+{lvl * 12}% изумруды"),
            "helmet" => new PassiveBonus("atkSpdPct", lvl * 8, $"+{lvl * 8}% скорость"),
            _ => new PassiveBonus("critDmg", lvl * 20, $"+{lvl * 20}% сила крита"),
        };
    }

    public static readonly CaseDef[] Cases =
    {
        new("wood", "Деревянный кейс", "case_wood", 120, Color.FromHtml("#EAD6BC"), 1, null, new[] { 68f, 28f, 4f, 0f, 0f, 0f }, 4, 8),
        new("iron", "Железный кейс", "case_iron", 450, Color.FromHtml("#DCE8F5"), 3, null, new[] { 0f, 58f, 34f, 8f, 0f, 0f }, 10, 20),
        new("diamond", "Алмазный кейс", "case_diamond", 2200, Color.FromHtml("#D2FAFF"), 5, "birch", new[] { 0f, 0f, 54f, 36f, 10f, 0f }, 24, 42),
        new("mythic", "Незеритовый кейс", "case_mythic", 9500, Color.FromHtml("#FFE0E7"), 7, "frost", new[] { 0f, 0f, 0f, 55f, 37f, 8f }, 50, 90),
    };

    public static readonly Dictionary<string, DifficultyDef> Difficulties = new()
    {
        ["normal"] = new DifficultyDef("normal", "Обычный ×1", 1.0f, 1.0f, 1.0f),
        ["heroic"] = new DifficultyDef("heroic", "Героический ×1.65", 1.75f, 1.35f, 1.65f),
    };

    public static readonly PetDef[] Pets =
    {
        new("wolf", "Пиксельный Волк", "pet_wolf", 1, 220, "Кусает врагов рядом", 110, 20, 1.65f),
        new("allay", "Аллей-Фея", "pet_allay", 3, 950, "Собирает лут и лечит каждые 7с", 260, 45, 1.68f),
        new("mini_golem", "Мини-Голем", "pet_golem", 5, 3200, "Бьёт валуном по площади со станом", 650, 110, 1.72f),
    };

    public static readonly QuestTemplate[] QuestTemplates =
    {
        new("kills", "Убить мобов", "kills", 25, 35, 55, 10, 0, "wood"),
        new("dashes", "Сделать рывков", "dashesUsed", 5, 6, 55, 8, 1, null),
        new("combo", "Набить комбо", "maxCombo", 15, 12, 75, 12, 0, null),
        new("cases", "Открыть кейсов", "casesOpened", 1, 2, 80, 14, 1, "wood"),
        new("buildings", "Улучшить постройки", "buildingsUpgraded", 2, 3, 95, 18, 0, null),
        new("miniboss", "Победить мини-боссов", "miniBosses", 1, 2, 120, 24, 1, "iron"),
        new("minigame", "Сыграть мини-игр", "minigamesPlayed", 1, 2, 75, 14, 1, null),
    };

    public static readonly Dictionary<string, EvolutionDef> Evolutions = new()
    {
        ["sword"] = new("sword", "Клинок Края", "sword", "Удар 360° + волна по врагам!"),
        ["shield"] = new("shield", "Эгида Титана", "shield", "2 заряда щита + мощный взрыв!"),
        ["bow"] = new("bow", "Штормовой Арбалет", "bow", "Стрелы пробивают 3 врагов!"),
        ["lightning"] = new("lightning", "Гнев Зевса", "lightning", "Цепная молния бьёт 4 цели + стан!"),
        ["comet"] = new("comet", "Метеоритный Дождь", "comet", "4 кометы с огненным кратером!"),
        ["summon"] = new("summon", "Легион Базы", "summon", "5 элитных рыцарей с AoE!"),
        ["pickaxes"] = new("pickaxes", "Незеритовый Вихрь", "pickaxe", "6 кирок сбивают снаряды!"),
        ["fire"] = new("fire", "Инферно", "fire", "Двойная огненная нова!"),
        ["frost_nova"] = new("frost_nova", "Абсолютный Ноль", "frost_nova", "Заморозка + 10 ледяных осколков!"),
        ["tnt_barrage"] = new("tnt_barrage", "Ядерный ТНТ", "tnt_barrage", "3 мега-динамита!"),
    };

    public static readonly string[] BaseTierNames =
    {
        "Деревянная", "Каменная", "Железная", "Золотая", "Алмазная", "Мифическая",
    };

    public static readonly Dictionary<string, SlotDef> Slots = new()
    {
        ["weapon"] = new("weapon", "Меч", "dmg", "Урон", 9),
        ["armor"] = new("armor", "Броня", "hp", "ОЗ", 42),
        ["helmet"] = new("helmet", "Шлем", "armor", "Защ", 3),
        ["amulet"] = new("amulet", "Амулет", "crit", "Крит%", 4),
    };

    public static readonly string[] SlotOrder = { "weapon", "armor", "helmet", "amulet" };

    public static readonly StageDef[] Stages =
    {
        new(
            "meadow", "Солнечный Луг", "Луг", 360f, 1, Color.FromHtml("#63C74D"),
            "Слизни, зомби, скелеты и криперы", "meadow",
            1.85f, 1.48f, 1.0f,
            new BossDef("slime_king", "Гигантский Слизень", 760, 20, 74f, 1.75f, "wood"),
            new BossDef("zombie", "Железный Зомби", 1450, 25, 80f, 1.85f, "wood"),
            new BossDef("slime_king", "Король Слизней", 2850, 31, 82f, 2.35f, "iron"),
            new PoolSegment[]
            {
                new(0f, new[] { "slime", "zombie" }),
                new(30f, new[] { "slime", "zombie", "skeleton" }),
                new(55f, new[] { "zombie", "skeleton", "spider", "shield_zombie" }),
                new(100f, new[] { "zombie", "skeleton", "spider", "creeper", "witch" }),
                new(145f, new[] { "shield_zombie", "skeleton", "spider", "creeper", "enderman", "witch" }),
            }),
        new(
            "birch", "Золотой Лес", "Лес", 360f, 2, Color.FromHtml("#E6B84C"),
            "Пауки, криперы и древний голем", "birch",
            3.5f, 2.05f, 2.2f,
            new BossDef("spider", "Королева Пауков", 1380, 26, 96f, 1.8f, "wood"),
            new BossDef("skeleton", "Скелет-Командир", 2250, 30, 84f, 1.9f, "iron"),
            new BossDef("golem", "Древний Голем", 4400, 37, 74f, 2.4f, "iron"),
            new PoolSegment[]
            {
                new(0f, new[] { "slime", "spider", "shield_zombie" }),
                new(45f, new[] { "zombie", "spider", "skeleton", "witch" }),
                new(125f, new[] { "skeleton", "spider", "creeper", "enderman" }),
                new(225f, new[] { "shield_zombie", "skeleton", "creeper", "witch", "enderman" }),
            }),
        new(
            "frost", "Ледяные Пики", "Пики", 360f, 3, Color.FromHtml("#5CE1FF"),
            "Снежные големы и повелитель вьюги", "frost",
            5.6f, 2.75f, 4.5f,
            new BossDef("frost_skeleton", "Ледяной Скелет", 2150, 32, 86f, 1.85f, "iron"),
            new BossDef("snow_golem", "Снежный Голем", 3400, 38, 78f, 2.0f, "iron"),
            new BossDef("ice_lord", "Повелитель Вьюги", 6500, 45, 82f, 2.45f, "diamond"),
            new PoolSegment[]
            {
                new(0f, new[] { "slime", "frost_skeleton", "shield_zombie" }),
                new(55f, new[] { "frost_skeleton", "spider", "witch" }),
                new(135f, new[] { "frost_skeleton", "creeper", "snow_golem", "enderman" }),
                new(230f, new[] { "frost_skeleton", "snow_golem", "creeper", "enderman", "witch" }),
            }),
        new(
            "nether", "Лавовый Форт", "Форт", 360f, 4, Color.FromHtml("#E04632"),
            "Пиглины, ифриты и владыка Незера", "nether",
            8.4f, 3.5f, 9.0f,
            new BossDef("piglin", "Брутальный Пиглин", 3200, 39, 90f, 1.9f, "diamond"),
            new BossDef("blaze", "Огненный Ифрит", 4900, 44, 90f, 2.0f, "diamond"),
            new BossDef("nether_lord", "Владыка Незера", 9200, 54, 84f, 2.5f, "mythic"),
            new PoolSegment[]
            {
                new(0f, new[] { "piglin", "shield_zombie" }),
                new(48f, new[] { "piglin", "skeleton", "blaze", "witch" }),
                new(130f, new[] { "piglin", "blaze", "creeper", "enderman" }),
                new(225f, new[] { "piglin", "blaze", "creeper", "enderman", "witch" }),
            }),
    };

    public static readonly BuildingDef[] Buildings =
    {
        new("keep", "Ратуша", "keep", 10, "Открывает карты, кейсы и мини-игры", 160, 30, 2.05f),
        new("farm", "Пшеничная Ферма", "farm", 15, "Пассивные изумруды (даже офлайн)", 60, 0, 1.65f),
        new("mine", "Шахта", "mine", 15, "Пассивная руда и бонус добычи", 75, 0, 1.68f),
        new("smithy", "Кузница", "smithy", 10, "Повышает шанс редких вещей в кейсах", 110, 25, 1.78f),
        new("enchant", "Башня Зачарований", "enchant", 10, "+ОЗ, +Урон героя и быстрее опыт", 140, 35, 1.82f),
    };

    public static readonly HeroUpgradeDef[] HeroUpgrades =
    {
        new("atk", "Сила удара", "sword", "+5 урона меча", 45, 8, 1.56f),
        new("hp", "Крепкое здоровье", "apple", "+28 макс. ОЗ", 45, 8, 1.55f),
        new("spd", "Ловкость рук", "pickaxe", "+8% скорости атаки", 65, 12, 1.60f),
        new("crit", "Точность крита", "lightning", "+3% шанса крита", 75, 15, 1.64f),
        new("magnet", "Магнит лута", "emerald", "+20 к радиусу сбора", 50, 8, 1.55f),
    };

    public static readonly PerkDef[] Perks =
    {
        // Tier 1 (Lv 1+)
        new("sword", "Острый клинок", "sword", "+25% урона меча и шире удар", 5, 1),
        new("shield", "Энергощит", "shield", "Блокирует удар и отбрасывает врагов", 5, 1),
        new("lightning", "Грозовая молния", "lightning", "Бьёт случайных врагов сверху", 5, 1),
        new("bow", "Зачарованный лук", "bow", "Сам стреляет стрелами по врагам", 5, 1),
        new("haste", "Зелье скорости", "boots", "+15% скорость бега и атаки", 4, 1),
        new("apple", "Золотое яблоко", "apple", "Лечит 35% ОЗ и +25 макс. ОЗ", 99, 1),

        // Tier 2 (Lv 3+)
        new("comet", "Огненная Комета", "comet", "Обрушивает метеоры с кратером огня", 5, 3),
        new("summon", "Призыв Союзников", "summon", "Спавнит рыцарей, бьющих мобов", 5, 3),
        new("pickaxes", "Крутящиеся кирки", "pickaxe", "Кирки вращаются вокруг героя", 5, 3),
        new("fire", "Кольцо огня", "fire", "Периодически обжигает всех рядом", 5, 3),
        new("magnet", "Магнит опыта", "xp", "+50 радиус притяжения лута", 4, 3),

        // Tier 3 (Lv 5+)
        new("frost_nova", "Ледяная Нова", "frost_nova", "Замораживает врагов на 1.5с + урон", 5, 5),
        new("tnt_barrage", "Бросок ТНТ", "tnt_barrage", "Швыряет динамит в толпу врагов", 5, 5),
        new("vampirism", "Кровавая Жатва", "vampirism", "+4% вампиризм и +6% крит", 4, 5),
    };

    public static readonly MiniGameDef[] MiniGames =
    {
        new("mine", "Алмазная Шахта", "pickaxe", Color.FromHtml("#4FC3F7"), 1, "Бей по жиле в зелёной зоне! Комбо даёт руду и кейс."),
        new("fishing", "Удачная Рыбалка", "fish", Color.FromHtml("#29B6F6"), 2, "Удерживай поплавок на рыбе и вытаскивай кейсы."),
        new("defense", "Оборона Базы", "keep", Color.FromHtml("#8BC34A"), 2, "25 секунд! Стреляй из башни по волнам мобов."),
    };

    public static string FormatTime(float sec)
    {
        int s = Math.Max(0, (int)MathF.Floor(sec));
        return $"{s / 60:00}:{s % 60:00}";
    }

    public static string FormatNum(double n)
    {
        long v = (long)Math.Floor(n);
        if (v >= 1_000_000) return $"{v / 1_000_000.0:0.#}М";
        if (v >= 10_000) return $"{v / 1_000.0:0.#}К";
        return v.ToString();
    }
}
