using System;
using System.Collections.Generic;
using System.Linq;
using Godot;

namespace CraftBase.Data;

public enum AbilityArchetype
{
    Legacy,
    ProjectileVolley,
    BoomerangArc,
    OrbitRing,
    SkyStrike,
    PulseNova,
    GroundZone,
    ChainArc,
    TurretTotem,
    CompanionSummon,
    BeamSweep,
    ReactiveProc,
    TacticalPassive,
}

public enum StatusKind
{
    None,
    Slow,
    Freeze,
    Stun,
    Burn,
    Poison,
    Pull,
    Push,
}

public sealed record AbilitySpec(
    AbilityArchetype Archetype,
    string PrimaryHex,
    string AccentHex,
    float BaseCd,
    float CdStep,
    float BaseDmg,
    float DmgStep,
    float RangeOrRad,
    int BaseCount,
    int CountPer2Lv,
    int Pierce,
    StatusKind Status,
    string PassiveKey = "",
    float PassiveVal = 0f);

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
    int MinLevel,
    string? StageId = null,
    AbilitySpec? Spec = null);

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
        // ===== 10 NEW LEVELS (5–14) =====
        new(
            "desert", "Песчаный Храм", "Храм", 360f, 5, Color.FromHtml("#F4D35E"),
            "Кадавры, скорпионы и фараон пустыни", "desert",
            12.2f, 4.35f, 15.5f,
            new BossDef("husk", "Песчаный Страж", 4500, 46, 86f, 1.9f, "iron"),
            new BossDef("spider", "Скорпион Пустыни", 6900, 52, 98f, 1.95f, "diamond"),
            new BossDef("pharaoh", "Фараон Пустыни", 13200, 62, 84f, 2.5f, "diamond"),
            new PoolSegment[]
            {
                new(0f, new[] { "husk", "skeleton" }),
                new(50f, new[] { "husk", "spider", "skeleton", "witch" }),
                new(135f, new[] { "husk", "spider", "creeper", "witch" }),
                new(230f, new[] { "husk", "skeleton", "spider", "creeper", "witch" }),
            }),
        new(
            "mushroom", "Грибной Остров", "Грибы", 360f, 6, Color.FromHtml("#C084FC"),
            "Споровые слизни и грибной титан", "mushroom",
            17.5f, 5.3f, 25.0f,
            new BossDef("spore_slime", "Гигантский Мухомор", 6400, 54, 82f, 1.95f, "iron"),
            new BossDef("witch", "Споровая Ведьма", 9800, 60, 84f, 1.95f, "diamond"),
            new BossDef("mushroom_titan", "Грибной Титан", 18800, 72, 80f, 2.5f, "diamond"),
            new PoolSegment[]
            {
                new(0f, new[] { "spore_slime", "mushroom_cow" }),
                new(50f, new[] { "spore_slime", "mushroom_cow", "witch" }),
                new(135f, new[] { "spore_slime", "witch", "creeper", "enderman" }),
                new(230f, new[] { "spore_slime", "mushroom_cow", "witch", "creeper", "enderman" }),
            }),
        new(
            "jungle", "Храм Джунглей", "Джунгли", 360f, 7, Color.FromHtml("#22C55E"),
            "Ядовитые пауки и идол джунглей", "jungle",
            24.5f, 6.4f, 39.0f,
            new BossDef("jungle_spider", "Ядовитый Паук", 9100, 63, 100f, 1.95f, "diamond"),
            new BossDef("shield_zombie", "Вождь Джунглей", 14000, 70, 82f, 2.0f, "diamond"),
            new BossDef("jungle_idol", "Идол Джунглей", 26500, 82, 78f, 2.55f, "diamond"),
            new PoolSegment[]
            {
                new(0f, new[] { "jungle_spider", "zombie" }),
                new(50f, new[] { "jungle_spider", "zombie", "witch", "creeper" }),
                new(135f, new[] { "jungle_spider", "shield_zombie", "witch", "creeper" }),
                new(230f, new[] { "jungle_spider", "zombie", "creeper", "witch", "shield_zombie" }),
            }),
        new(
            "ocean", "Океанский Монумент", "Океан", 360f, 8, Color.FromHtml("#06B6D4"),
            "Утопленники, стражи и древний страж", "ocean",
            34.0f, 7.7f, 60.0f,
            new BossDef("drowned", "Капитан Утопленников", 12800, 74, 86f, 1.95f, "diamond"),
            new BossDef("guardian", "Призмариновый Страж", 19500, 82, 82f, 2.0f, "diamond"),
            new BossDef("elder_guardian", "Древний Страж", 37500, 96, 78f, 2.55f, "mythic"),
            new PoolSegment[]
            {
                new(0f, new[] { "drowned", "frost_skeleton" }),
                new(50f, new[] { "drowned", "guardian", "frost_skeleton" }),
                new(135f, new[] { "drowned", "guardian", "witch", "snow_golem" }),
                new(230f, new[] { "drowned", "guardian", "frost_skeleton", "witch", "snow_golem" }),
            }),
        new(
            "mansion", "Тёмный Особняк", "Особняк", 360f, 9, Color.FromHtml("#6D28D9"),
            "Поборники, вызыватели и архивызыватель", "mansion",
            47.0f, 9.2f, 90.0f,
            new BossDef("vindicator", "Мясник-Поборник", 17800, 86, 94f, 1.95f, "diamond"),
            new BossDef("evoker", "Тёмный Маг", 27500, 96, 84f, 2.0f, "mythic"),
            new BossDef("arch_evoker", "Архивызыватель", 52000, 112, 84f, 2.55f, "mythic"),
            new PoolSegment[]
            {
                new(0f, new[] { "vindicator", "shield_zombie" }),
                new(50f, new[] { "vindicator", "evoker", "witch" }),
                new(135f, new[] { "vindicator", "evoker", "shield_zombie", "enderman" }),
                new(230f, new[] { "vindicator", "evoker", "witch", "shield_zombie", "enderman" }),
            }),
        new(
            "amethyst", "Аметистовая Жеода", "Жеода", 360f, 10, Color.FromHtml("#E879F9"),
            "Кристальные слизни и аметистовый колосс", "amethyst",
            64.0f, 11.0f, 135.0f,
            new BossDef("crystal_slime", "Кристальный Слизень", 24500, 100, 88f, 2.0f, "diamond"),
            new BossDef("evoker", "Аметистовый Маг", 38000, 112, 86f, 2.05f, "mythic"),
            new BossDef("amethyst_golem", "Аметистовый Колосс", 72000, 128, 78f, 2.6f, "mythic"),
            new PoolSegment[]
            {
                new(0f, new[] { "crystal_slime", "enderman" }),
                new(50f, new[] { "crystal_slime", "guardian", "enderman" }),
                new(135f, new[] { "crystal_slime", "guardian", "blaze", "evoker" }),
                new(230f, new[] { "crystal_slime", "enderman", "guardian", "blaze", "evoker" }),
            }),
        new(
            "basalt", "Базальтовые Дельты", "Дельты", 360f, 11, Color.FromHtml("#F97316"),
            "Магмакубы, ифриты и магмовый владыка", "basalt",
            88.0f, 13.0f, 200.0f,
            new BossDef("magma_cube", "Мега-Магмакуб", 34000, 116, 86f, 2.05f, "diamond"),
            new BossDef("blaze", "Пылающий Капитан", 52000, 128, 92f, 2.1f, "mythic"),
            new BossDef("magma_lord", "Магмовый Владыка", 98000, 148, 82f, 2.6f, "mythic"),
            new PoolSegment[]
            {
                new(0f, new[] { "magma_cube", "piglin" }),
                new(50f, new[] { "magma_cube", "blaze", "piglin" }),
                new(135f, new[] { "magma_cube", "blaze", "creeper", "vindicator" }),
                new(230f, new[] { "magma_cube", "blaze", "piglin", "creeper", "vindicator" }),
            }),
        new(
            "deepdark", "Глубокая Тьма", "Тьма", 360f, 12, Color.FromHtml("#0D9488"),
            "Скалк-охотники, фантомы и Надзиратель", "deepdark",
            120.0f, 15.5f, 295.0f,
            new BossDef("sculk_crawler", "Скалк-Охотник", 46500, 134, 94f, 2.0f, "mythic"),
            new BossDef("enderman", "Эхо-Фантом", 72000, 148, 96f, 2.1f, "mythic"),
            new BossDef("warden", "Надзиратель", 136000, 172, 82f, 2.65f, "mythic"),
            new PoolSegment[]
            {
                new(0f, new[] { "sculk_crawler", "enderman" }),
                new(50f, new[] { "sculk_crawler", "enderman", "evoker" }),
                new(135f, new[] { "sculk_crawler", "evoker", "vindicator", "drowned" }),
                new(230f, new[] { "sculk_crawler", "enderman", "evoker", "vindicator", "drowned" }),
            }),
        new(
            "bastion", "Золотой Бастион", "Бастион", 360f, 13, Color.FromHtml("#F59E0B"),
            "Визер-рыцари и король пиглинов", "bastion",
            164.0f, 18.5f, 430.0f,
            new BossDef("wither_skeleton", "Визер-Рыцарь", 64000, 156, 92f, 2.05f, "mythic"),
            new BossDef("piglin", "Золотой Палач", 98000, 172, 94f, 2.15f, "mythic"),
            new BossDef("piglin_king", "Король Пиглинов", 185000, 198, 86f, 2.65f, "mythic"),
            new PoolSegment[]
            {
                new(0f, new[] { "piglin", "wither_skeleton" }),
                new(50f, new[] { "piglin", "wither_skeleton", "blaze" }),
                new(135f, new[] { "piglin", "wither_skeleton", "magma_cube", "shield_zombie" }),
                new(230f, new[] { "piglin", "wither_skeleton", "blaze", "magma_cube", "shield_zombie" }),
            }),
        new(
            "end_citadel", "Цитадель Края", "Край", 360f, 14, Color.FromHtml("#A855F7"),
            "Шалкеры, странники и Дракон Края", "end_citadel",
            225.0f, 22.0f, 640.0f,
            new BossDef("shulker", "Архи-Шалкер", 88000, 182, 82f, 2.1f, "mythic"),
            new BossDef("wither_skeleton", "Визер-Полководец", 135000, 202, 94f, 2.15f, "mythic"),
            new BossDef("ender_dragon", "Дракон Края", 260000, 232, 92f, 2.75f, "mythic"),
            new PoolSegment[]
            {
                new(0f, new[] { "shulker", "enderman" }),
                new(50f, new[] { "shulker", "enderman", "wither_skeleton" }),
                new(135f, new[] { "shulker", "enderman", "sculk_crawler", "evoker" }),
                new(230f, new[] { "shulker", "enderman", "wither_skeleton", "sculk_crawler", "evoker" }),
            }),
    };

    public static int GetStageIndex(string stageId)
    {
        return Array.FindIndex(Stages, s => s.Id == stageId);
    }

    public static PerkDef[] GetStagePerks(string stageId)
    {
        return Perks.Where(p => p.StageId == stageId).ToArray();
    }

    public static readonly BuildingDef[] Buildings =
    {
        new("keep", "Ратуша", "keep", 15, "Открывает карты, кейсы и мини-игры", 160, 30, 2.05f),
        new("farm", "Пшеничная Ферма", "farm", 20, "Пассивные изумруды (даже офлайн)", 60, 0, 1.65f),
        new("mine", "Шахта", "mine", 20, "Пассивная руда и бонус добычи", 75, 0, 1.68f),
        new("smithy", "Кузница", "smithy", 15, "Повышает шанс редких вещей в кейсах", 110, 25, 1.78f),
        new("enchant", "Башня Зачарований", "enchant", 15, "+ОЗ, +Урон героя и быстрее опыт", 140, 35, 1.82f),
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
        // ===== 14 CLASSIC PERKS =====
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

        // ===== 50 NEW ABILITIES (5 PER NEW LEVEL, STAGES 5–14) =====

        // Stage 5: desert (MinLevel 4)
        new("sand_darts", "Песчаные дротики", "skill_sand_darts", "Веер острых песчаных игл по врагам", 5, 4, "desert",
            new AbilitySpec(AbilityArchetype.ProjectileVolley, "#F4D35E", "#C99A2E", 1.15f, 0.12f, 0.85f, 0.22f, 380f, 3, 1, 1, StatusKind.None)),
        new("quicksand", "Зыбучий песок", "skill_quicksand", "Воронка замедляет и грызёт мобов", 5, 4, "desert",
            new AbilitySpec(AbilityArchetype.GroundZone, "#D4A359", "#8D5E24", 4.6f, 0.35f, 0.48f, 0.14f, 82f, 1, 0, 0, StatusKind.Slow)),
        new("sun_beam", "Луч солнца", "skill_sun_beam", "Обжигает врагов с неба огнём", 5, 4, "desert",
            new AbilitySpec(AbilityArchetype.SkyStrike, "#FFE042", "#FF9F1C", 3.4f, 0.30f, 1.85f, 0.42f, 70f, 1, 1, 0, StatusKind.Burn)),
        new("cactus_thorns", "Шипы кактуса", "skill_cactus_thorns", "Выбрасывает шипы при ударе и рывке", 5, 4, "desert",
            new AbilitySpec(AbilityArchetype.ReactiveProc, "#4ADE80", "#166534", 0.0f, 0.0f, 0.95f, 0.24f, 260f, 8, 2, 1, StatusKind.Push, "armor", 3f)),
        new("desert_obelisk", "Обелиск пустыни", "skill_desert_obelisk", "Ставит тотем, стреляющий по врагам", 5, 4, "desert",
            new AbilitySpec(AbilityArchetype.TurretTotem, "#EAB308", "#FEF08A", 6.5f, 0.45f, 0.82f, 0.20f, 270f, 1, 0, 1, StatusKind.None)),

        // Stage 6: mushroom (MinLevel 5)
        new("spore_cloud", "Облако спор", "skill_spore_cloud", "Ядовитая волна отравляет всех вокруг", 5, 5, "mushroom",
            new AbilitySpec(AbilityArchetype.PulseNova, "#C084FC", "#4ADE80", 3.2f, 0.28f, 1.15f, 0.26f, 128f, 1, 0, 0, StatusKind.Poison)),
        new("bouncy_shroom", "Прыгучий гриб", "skill_bouncy_shroom", "Швыряет гриб-бумеранг туда и обратно", 5, 5, "mushroom",
            new AbilitySpec(AbilityArchetype.BoomerangArc, "#EF4444", "#FDE68A", 2.2f, 0.18f, 1.35f, 0.30f, 240f, 1, 1, 99, StatusKind.None)),
        new("mycelium_trap", "Мицелий-ловушка", "skill_mycelium_trap", "Грибница травит врагов в зоне", 5, 5, "mushroom",
            new AbilitySpec(AbilityArchetype.GroundZone, "#A855F7", "#86EFAC", 4.4f, 0.34f, 0.56f, 0.16f, 88f, 1, 0, 0, StatusKind.Poison)),
        new("spore_turret", "Грибная турель", "skill_spore_turret", "Спавнит гриб, плюющийся ядом", 5, 5, "mushroom",
            new AbilitySpec(AbilityArchetype.TurretTotem, "#EC4899", "#4ADE80", 6.6f, 0.45f, 0.85f, 0.22f, 280f, 1, 0, 0, StatusKind.Poison)),
        new("regen_spores", "Целебные споры", "skill_regen_spores", "Реген ОЗ каждую секунду и +макс. ОЗ", 5, 5, "mushroom",
            new AbilitySpec(AbilityArchetype.TacticalPassive, "#4ADE80", "#E879F9", 1.0f, 0.0f, 0f, 0f, 0f, 1, 0, 0, StatusKind.None, "regen_hp", 20f)),

        // Stage 7: jungle (MinLevel 6)
        new("poison_dart", "Ядовитый дротик", "skill_poison_dart", "Быстрые отравляющие стрелы джунглей", 5, 6, "jungle",
            new AbilitySpec(AbilityArchetype.ProjectileVolley, "#4ADE80", "#14532D", 1.05f, 0.10f, 0.90f, 0.22f, 410f, 2, 1, 1, StatusKind.Poison)),
        new("vine_whip", "Удар лианы", "skill_vine_whip", "Пробивающий луч оглушает линию врагов", 5, 6, "jungle",
            new AbilitySpec(AbilityArchetype.BeamSweep, "#22C55E", "#A3E635", 2.8f, 0.24f, 1.65f, 0.36f, 280f, 1, 0, 99, StatusKind.Stun)),
        new("jungle_machete", "Мачете джунглей", "skill_jungle_machete", "Возвратный клинок режет толпу дважды", 5, 6, "jungle",
            new AbilitySpec(AbilityArchetype.BoomerangArc, "#16A34A", "#FACC15", 2.1f, 0.18f, 1.45f, 0.32f, 260f, 1, 1, 99, StatusKind.None)),
        new("temple_boulder", "Валун храма", "skill_temple_boulder", "Обрушивает камень со станом с небес", 5, 6, "jungle",
            new AbilitySpec(AbilityArchetype.SkyStrike, "#94A3B8", "#65A30D", 3.6f, 0.32f, 2.25f, 0.48f, 84f, 1, 1, 0, StatusKind.Stun)),
        new("wild_agility", "Ловкость зверя", "skill_wild_agility", "+скорость, -КД рывка и шанс уворота", 5, 6, "jungle",
            new AbilitySpec(AbilityArchetype.TacticalPassive, "#A3E635", "#059669", 1.0f, 0.0f, 0f, 0f, 0f, 1, 0, 0, StatusKind.None, "agility", 1f)),

        // Stage 8: ocean (MinLevel 7)
        new("trident_throw", "Бросок трезубца", "skill_trident_throw", "Пробивает до 3 врагов насквозь", 5, 7, "ocean",
            new AbilitySpec(AbilityArchetype.ProjectileVolley, "#06B6D4", "#67E8F9", 1.30f, 0.13f, 1.30f, 0.28f, 460f, 2, 1, 3, StatusKind.None)),
        new("tidal_wave", "Приливная волна", "skill_tidal_wave", "Мощный импульс отбрасывает толпу", 5, 7, "ocean",
            new AbilitySpec(AbilityArchetype.PulseNova, "#0EA5E9", "#BAE6FD", 3.1f, 0.26f, 1.45f, 0.34f, 148f, 1, 0, 0, StatusKind.Push)),
        new("guardian_laser", "Луч стража", "skill_guardian_laser", "Цепной лазер прыгает между врагами", 5, 7, "ocean",
            new AbilitySpec(AbilityArchetype.ChainArc, "#22D3EE", "#F97316", 2.5f, 0.22f, 1.38f, 0.30f, 230f, 3, 1, 0, StatusKind.None)),
        new("coral_orbit", "Коралловый круг", "skill_coral_orbit", "Кораллы вращаются и режут мобов", 5, 7, "ocean",
            new AbilitySpec(AbilityArchetype.OrbitRing, "#FB7185", "#22D3EE", 0.0f, 0.0f, 0.90f, 0.22f, 84f, 2, 1, 0, StatusKind.None)),
        new("bubble_turret", "Башня пузырей", "skill_bubble_turret", "Тотем замедляет врагов пузырями", 5, 7, "ocean",
            new AbilitySpec(AbilityArchetype.TurretTotem, "#38BDF8", "#E0F2FE", 6.2f, 0.42f, 0.88f, 0.24f, 290f, 1, 0, 1, StatusKind.Slow)),

        // Stage 9: mansion (MinLevel 8)
        new("evoker_fangs", "Клыки мага", "skill_evoker_fangs", "Клыки бьют из земли и оглушают", 5, 8, "mansion",
            new AbilitySpec(AbilityArchetype.SkyStrike, "#94A3B8", "#6D28D9", 3.2f, 0.28f, 2.05f, 0.45f, 76f, 2, 1, 0, StatusKind.Stun)),
        new("vex_swarm", "Рой досаждателей", "skill_vex_swarm", "Призывает быстрых духов-союзников", 5, 8, "mansion",
            new AbilitySpec(AbilityArchetype.CompanionSummon, "#7DD3FC", "#4C1D95", 5.2f, 0.40f, 1.05f, 0.26f, 340f, 2, 1, 0, StatusKind.None)),
        new("dark_axe", "Тёмный топор", "skill_dark_axe", "Тяжёлый бумеранг с мощным отбросом", 5, 8, "mansion",
            new AbilitySpec(AbilityArchetype.BoomerangArc, "#475569", "#C084FC", 2.3f, 0.20f, 1.80f, 0.38f, 270f, 1, 1, 99, StatusKind.Push)),
        new("totem_ward", "Тотем бессмертия", "skill_totem_ward", "+броня и 1 воскрешение за бой", 5, 8, "mansion",
            new AbilitySpec(AbilityArchetype.TacticalPassive, "#FFD43B", "#10B981", 1.0f, 0.0f, 0f, 0f, 0f, 1, 0, 0, StatusKind.None, "totem_revive", 4f)),
        new("shadow_chain", "Теневая цепь", "skill_shadow_chain", "Цепь тьмы бьёт и замедляет врагов", 5, 8, "mansion",
            new AbilitySpec(AbilityArchetype.ChainArc, "#7C3AED", "#E879F9", 2.7f, 0.24f, 1.45f, 0.32f, 240f, 3, 1, 0, StatusKind.Slow)),

        // Stage 10: amethyst (MinLevel 9)
        new("amethyst_shards", "Осколки аметиста", "skill_amethyst_shards", "Веер острых кристальных осколков", 5, 9, "amethyst",
            new AbilitySpec(AbilityArchetype.ProjectileVolley, "#E879F9", "#A855F7", 1.10f, 0.11f, 1.10f, 0.26f, 420f, 4, 1, 2, StatusKind.None)),
        new("crystal_orbs", "Аметистовые сферы", "skill_crystal_orbs", "Сферы кружат и сбивают снаряды", 5, 9, "amethyst",
            new AbilitySpec(AbilityArchetype.OrbitRing, "#C084FC", "#FDF4FF", 0.0f, 0.0f, 1.12f, 0.28f, 92f, 3, 1, 0, StatusKind.None)),
        new("prism_beam", "Призменный луч", "skill_prism_beam", "Яркий луч света прошивает линию мобов", 5, 9, "amethyst",
            new AbilitySpec(AbilityArchetype.BeamSweep, "#F0ABFC", "#38BDF8", 2.6f, 0.22f, 2.00f, 0.44f, 320f, 1, 0, 99, StatusKind.None)),
        new("geode_spikes", "Шипы жеоды", "skill_geode_spikes", "Кристальная зона замедляет и режет", 5, 9, "amethyst",
            new AbilitySpec(AbilityArchetype.GroundZone, "#A855F7", "#F5D0FE", 4.2f, 0.32f, 0.72f, 0.20f, 94f, 1, 0, 0, StatusKind.Slow)),
        new("crystal_echo", "Эхо кристалла", "skill_crystal_echo", "+крит, +сила крита и -КД способностей", 5, 9, "amethyst",
            new AbilitySpec(AbilityArchetype.TacticalPassive, "#E879F9", "#60A5FA", 1.0f, 0.0f, 0f, 0f, 0f, 1, 0, 0, StatusKind.None, "echo_crit", 5f)),

        // Stage 11: basalt (MinLevel 10)
        new("magma_orbs", "Магмовые ядра", "skill_magma_orbs", "Пылающие орбиты обжигают врагов", 5, 10, "basalt",
            new AbilitySpec(AbilityArchetype.OrbitRing, "#F97316", "#FDE047", 0.0f, 0.0f, 1.15f, 0.28f, 88f, 3, 1, 0, StatusKind.Burn)),
        new("lava_geyser", "Лавовый гейзер", "skill_lava_geyser", "Кипящая лава сжигает врагов в круге", 5, 10, "basalt",
            new AbilitySpec(AbilityArchetype.GroundZone, "#EA580C", "#FACC15", 4.0f, 0.32f, 0.78f, 0.22f, 96f, 1, 0, 0, StatusKind.Burn)),
        new("blaze_barrage", "Залп ифрита", "skill_blaze_barrage", "Огненные шары поджигают цель", 5, 10, "basalt",
            new AbilitySpec(AbilityArchetype.ProjectileVolley, "#FB923C", "#FEF08A", 1.20f, 0.12f, 1.22f, 0.28f, 430f, 3, 1, 1, StatusKind.Burn)),
        new("volcanic_slam", "Вулканический удар", "skill_volcanic_slam", "Волна лавы оглушает всех вокруг", 5, 10, "basalt",
            new AbilitySpec(AbilityArchetype.PulseNova, "#DC2626", "#FDE047", 3.4f, 0.28f, 1.85f, 0.42f, 152f, 1, 0, 0, StatusKind.Stun)),
        new("basalt_armor", "Базальтовая броня", "skill_basalt_armor", "+броня и бонус урона при низком ОЗ", 5, 10, "basalt",
            new AbilitySpec(AbilityArchetype.TacticalPassive, "#64748B", "#F97316", 1.0f, 0.0f, 0f, 0f, 0f, 1, 0, 0, StatusKind.None, "berserk_armor", 5f)),

        // Stage 12: deepdark (MinLevel 11)
        new("sonic_boom", "Звуковой удар", "skill_sonic_boom", "Волна Надзирателя бьёт и оглушает", 5, 11, "deepdark",
            new AbilitySpec(AbilityArchetype.BeamSweep, "#14B8A6", "#99F6E4", 2.9f, 0.24f, 2.35f, 0.50f, 350f, 1, 0, 99, StatusKind.Stun)),
        new("sculk_shriek", "Крик скалка", "skill_sculk_shriek", "Тёмная волна отшвыривает орду", 5, 11, "deepdark",
            new AbilitySpec(AbilityArchetype.PulseNova, "#0F766E", "#5EEAD4", 3.0f, 0.25f, 1.75f, 0.40f, 165f, 1, 0, 0, StatusKind.Push)),
        new("sculk_saw", "Пила скалка", "skill_sculk_saw", "Острый диск прорезает толпу и назад", 5, 11, "deepdark",
            new AbilitySpec(AbilityArchetype.BoomerangArc, "#0D9488", "#2DD4BF", 2.0f, 0.16f, 1.95f, 0.44f, 290f, 1, 1, 99, StatusKind.None)),
        new("echo_turret", "Эхо-сенсор", "skill_echo_turret", "Тотем оглушает врагов импульсами", 5, 11, "deepdark",
            new AbilitySpec(AbilityArchetype.TurretTotem, "#115E59", "#5EEAD4", 6.0f, 0.40f, 1.05f, 0.26f, 300f, 1, 0, 2, StatusKind.Stun)),
        new("soul_harvest", "Жатва душ", "skill_soul_harvest", "+вампиризм, +ярость и добивание", 5, 11, "deepdark",
            new AbilitySpec(AbilityArchetype.TacticalPassive, "#2DD4BF", "#06B6D4", 1.0f, 0.0f, 0f, 0f, 0f, 1, 0, 0, StatusKind.None, "soul_execute", 3f)),

        // Stage 13: bastion (MinLevel 12)
        new("gold_cleaver", "Золотой тесак", "skill_gold_cleaver", "Широкий золотой бумеранг бастиона", 5, 12, "bastion",
            new AbilitySpec(AbilityArchetype.BoomerangArc, "#F59E0B", "#FEF08A", 2.0f, 0.16f, 2.05f, 0.46f, 285f, 1, 1, 99, StatusKind.None)),
        new("wither_skulls", "Черепа визера", "skill_wither_skulls", "Тёмные черепа отравляют врагов", 5, 12, "bastion",
            new AbilitySpec(AbilityArchetype.ProjectileVolley, "#334155", "#A855F7", 1.25f, 0.12f, 1.48f, 0.34f, 440f, 3, 1, 2, StatusKind.Poison)),
        new("piglin_guard", "Стража пиглинов", "skill_piglin_guard", "Призывает мощных стражей бастиона", 5, 12, "bastion",
            new AbilitySpec(AbilityArchetype.CompanionSummon, "#F59E0B", "#F97316", 5.5f, 0.42f, 1.35f, 0.32f, 320f, 2, 1, 0, StatusKind.None)),
        new("gold_anvil", "Золотая наковальня", "skill_gold_anvil", "Падает с неба, станит и даёт изумруды", 5, 12, "bastion",
            new AbilitySpec(AbilityArchetype.SkyStrike, "#FFD43B", "#B45309", 3.5f, 0.30f, 2.55f, 0.56f, 88f, 1, 1, 0, StatusKind.Stun)),
        new("midas_touch", "Касание Мидаса", "skill_midas_touch", "+изумруды и +урон за серию комбо", 5, 12, "bastion",
            new AbilitySpec(AbilityArchetype.TacticalPassive, "#FACC15", "#F59E0B", 1.0f, 0.0f, 0f, 0f, 0f, 1, 0, 0, StatusKind.None, "midas", 15f)),

        // Stage 14: end_citadel (MinLevel 13)
        new("shulker_bolts", "Снаряды шалкера", "skill_shulker_bolts", "Самонаводящиеся сферы Края", 5, 13, "end_citadel",
            new AbilitySpec(AbilityArchetype.ProjectileVolley, "#D8B4FE", "#FFFFFF", 1.15f, 0.10f, 1.60f, 0.36f, 470f, 3, 1, 1, StatusKind.None)),
        new("void_rift", "Разлом Бездны", "skill_void_rift", "Стягивает всех врагов в чёрную дыру", 5, 13, "end_citadel",
            new AbilitySpec(AbilityArchetype.GroundZone, "#581C87", "#E879F9", 4.3f, 0.34f, 0.92f, 0.25f, 118f, 1, 0, 0, StatusKind.Pull)),
        new("end_crystal", "Кристалл Края", "skill_end_crystal", "Тотем обстреливает врагов пурпуром", 5, 13, "end_citadel",
            new AbilitySpec(AbilityArchetype.TurretTotem, "#E879F9", "#FFFFFF", 5.8f, 0.40f, 1.25f, 0.30f, 340f, 1, 0, 2, StatusKind.None)),
        new("dragon_breath", "Дыхание Дракона", "skill_dragon_breath", "Мощный фиолетовый луч сжигает орду", 5, 13, "end_citadel",
            new AbilitySpec(AbilityArchetype.BeamSweep, "#C084FC", "#F472B6", 2.5f, 0.20f, 2.50f, 0.55f, 360f, 1, 0, 99, StatusKind.Burn)),
        new("void_orbs", "Сферы Пустоты", "skill_void_orbs", "Орбиты Бездны уничтожают всё вокруг", 5, 13, "end_citadel",
            new AbilitySpec(AbilityArchetype.OrbitRing, "#9333EA", "#F0ABFC", 0.0f, 0.0f, 1.38f, 0.34f, 98f, 4, 1, 0, StatusKind.None)),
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
