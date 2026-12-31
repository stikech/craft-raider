using System;
using System.Collections.Generic;
using CraftBase.Data;
using Godot;

namespace CraftBase.Core;

public static class PixelArtFactory
{
    private static readonly Dictionary<string, ImageTexture> Cache = new();
    private static readonly Color Out = Color.FromHtml("#24170E");

    private static Image MakeImg(int w = 32, int h = 32) => Image.CreateEmpty(w, h, false, Image.Format.Rgba8);

    private static void Rect(Image img, int x, int y, int w, int h, Color c)
    {
        int iw = img.GetWidth();
        int ih = img.GetHeight();
        int x0 = Math.Max(0, x), y0 = Math.Max(0, y);
        int x1 = Math.Min(iw, x + w), y1 = Math.Min(ih, y + h);
        for (int py = y0; py < y1; py++)
            for (int px = x0; px < x1; px++)
                img.SetPixel(px, py, c);
    }

    private static float Hash(int x, int y, int seed = 1)
    {
        int h = unchecked(x * 374761393 + y * 668265263 + seed * 1442695041);
        h = unchecked((h ^ (h >> 13)) * 1274126177);
        return ((uint)(h ^ (h >> 16))) / 4294967295f;
    }

    private static void FillNoise(Image img, int x0, int y0, int w, int h, Color[] pal, int seed = 1)
    {
        for (int y = 0; y < h; y++)
            for (int x = 0; x < w; x++)
            {
                int idx = Math.Clamp((int)(Hash(x0 + x, y0 + y, seed) * pal.Length), 0, pal.Length - 1);
                int px = x0 + x, py = y0 + y;
                if (px >= 0 && py >= 0 && px < img.GetWidth() && py < img.GetHeight())
                    img.SetPixel(px, py, pal[idx]);
            }
    }

    private static void Box(Image img, int x, int y, int w, int h, Color fill, Color hi, Color shade, Color? border = null)
    {
        Rect(img, x, y, w, h, border ?? Out);
        Rect(img, x + 1, y + 1, w - 2, h - 2, fill);
        Rect(img, x + 1, y + 1, w - 2, 1, hi);
        Rect(img, x + 1, y + 1, 1, h - 2, hi);
        Rect(img, x + 1, y + h - 2, w - 2, 1, shade);
        Rect(img, x + w - 2, y + 1, 1, h - 2, shade);
    }

    private static ImageTexture ToTex(string key, Image img)
    {
        var tex = ImageTexture.CreateFromImage(img);
        Cache[key] = tex;
        return tex;
    }

    public static ImageTexture Get(string name)
    {
        if (Cache.TryGetValue(name, out var cached)) return cached;
        return name switch
        {
            "emerald" => ToTex(name, BuildEmerald()),
            "ore" => ToTex(name, BuildOre()),
            "ticket" => ToTex(name, BuildTicket()),
            "xp" => ToTex(name, BuildXp()),
            "apple" => ToTex(name, BuildApple()),
            "case_wood" => ToTex(name, BuildCase("wood")),
            "case_iron" => ToTex(name, BuildCase("iron")),
            "case_diamond" => ToTex(name, BuildCase("diamond")),
            "case_mythic" => ToTex(name, BuildCase("mythic")),
            "elite_crate" => ToTex(name, BuildEliteCrate()),
            "tnt" => ToTex(name, BuildTnt(false)),
            "tnt_barrage" => ToTex(name, BuildTnt(true)),
            "gold_vein" => ToTex(name, BuildGoldVein()),
            "magnet_star" => ToTex(name, BuildMagnetStar()),
            "sword" => ToTex(name, BuildSword(Color.FromHtml("#38BDF8"), Color.FromHtml("#0284C7"))),
            "bow" => ToTex(name, BuildBow()),
            "pickaxe" => ToTex(name, BuildPickaxe()),
            "lightning" => ToTex(name, BuildLightning()),
            "fire" => ToTex(name, BuildFire()),
            "shield" => ToTex(name, BuildShield()),
            "comet" => ToTex(name, BuildComet()),
            "summon" => ToTex(name, BuildSummon()),
            "frost_nova" => ToTex(name, BuildFrostNova()),
            "vampirism" => ToTex(name, BuildVampirism()),
            "boots" => ToTex(name, BuildBoots()),
            "fish" => ToTex(name, BuildFish()),
            "keep" => ToTex(name, BuildKeep()),
            "farm" => ToTex(name, BuildFarm()),
            "mine" => ToTex(name, BuildMine()),
            "smithy" => ToTex(name, BuildSmithy()),
            "enchant" => ToTex(name, BuildEnchant()),
            "villager" => ToTex(name, BuildVillager()),
            "ally_minion" => ToTex(name, BuildAllyMinion()),
            "pet_wolf" => ToTex(name, BuildPetWolf()),
            "pet_allay" => ToTex(name, BuildPetAllay()),
            "pet_golem" => ToTex(name, BuildPetGolem()),
            "water0" => ToTex(name, BuildWater(0)),
            "water1" => ToTex(name, BuildWater(1)),
            "cobble" => ToTex(name, BuildCobble()),
            _ when name.StartsWith("skill_") => ToTex(name, BuildSkillIcon(name["skill_".Length..])),
            _ => Get("emerald"),
        };
    }

    public static ImageTexture GetItem(string slot, int tier)
    {
        int t = Math.Clamp(tier, 0, GameConfig.Rarities.Length - 1);
        string key = $"item_{slot}_{t}";
        if (Cache.TryGetValue(key, out var cached)) return cached;
        var r = GameConfig.Rarities[t];
        Image img = slot switch
        {
            "weapon" => BuildSword(r.Color, r.Frame),
            "armor" => BuildArmor(r.Color, r.Frame),
            "helmet" => BuildHelmet(r.Color, r.Frame),
            _ => BuildAmulet(r.Color, r.Frame),
        };
        return ToTex(key, img);
    }

    public static ImageTexture GetHero(int weaponTier, int armorTier, int helmetTier, int walkFrame)
    {
        string key = $"hero_{weaponTier}_{armorTier}_{helmetTier}_{walkFrame}";
        if (Cache.TryGetValue(key, out var cached)) return cached;

        var img = MakeImg(32, 32);
        var shirt = armorTier >= 0 ? GameConfig.Rarities[armorTier].Color : Color.FromHtml("#29B6F6");
        var shirtDark = armorTier >= 0 ? GameConfig.Rarities[armorTier].Frame : Color.FromHtml("#0284C7");
        var wCol = GameConfig.Rarities[Math.Max(0, weaponTier)].Color;

        if (armorTier >= 2) Rect(img, 8, 13, 16, 11, armorTier >= 4 ? Color.FromHtml("#E11D48") : Color.FromHtml("#7C3AED"));

        Box(img, 9, 3, 14, 11, Color.FromHtml("#F6C7A6"), Color.FromHtml("#FFE2C7"), Color.FromHtml("#D9A079"));
        Rect(img, 10, 4, 12, 4, Color.FromHtml("#5D3A1A"));
        Rect(img, 12, 9, 3, 2, Colors.White); Rect(img, 13, 9, 2, 2, Color.FromHtml("#1E293B"));
        Rect(img, 17, 9, 3, 2, Colors.White); Rect(img, 18, 9, 2, 2, Color.FromHtml("#1E293B"));

        if (helmetTier >= 0)
        {
            var hc = GameConfig.Rarities[helmetTier];
            Box(img, 8, 1, 16, 7, hc.Color, Colors.White, hc.Frame);
            Rect(img, 9, 7, 2, 4, hc.Color);
            Rect(img, 21, 7, 2, 4, hc.Color);
        }

        Box(img, 8, 13, 16, 10, shirt, Colors.White, shirtDark);
        Rect(img, 13, 16, 6, 2, Colors.White);
        Box(img, 4, 14, 5, 8, Color.FromHtml("#F6C7A6"), Color.FromHtml("#FFE2C7"), Color.FromHtml("#D9A079"));
        Box(img, 23, 14, 5, 8, Color.FromHtml("#F6C7A6"), Color.FromHtml("#FFE2C7"), Color.FromHtml("#D9A079"));

        int lOff = walkFrame == 1 ? 2 : 0;
        int rOff = walkFrame == 2 ? 2 : 0;
        Box(img, 9, 22 + lOff, 6, 8, Color.FromHtml("#3B5BDB"), Color.FromHtml("#60A5FA"), Color.FromHtml("#1E3A8A"));
        Box(img, 17, 22 + rOff, 6, 8, Color.FromHtml("#3B5BDB"), Color.FromHtml("#60A5FA"), Color.FromHtml("#1E3A8A"));

        Rect(img, 25, 12, 4, 3, Color.FromHtml("#FFD43B"));
        for (int i = 0; i < 8; i++)
        {
            int sx = 25 + (int)(i * 0.4f), sy = 10 - i;
            Rect(img, sx, sy, 4, 3, Out);
            Rect(img, sx + 1, sy + 1, 2, 2, i > 5 ? Colors.White : wCol);
        }
        return ToTex(key, img);
    }

    public static ImageTexture GetBiomeTile(string biome, int variant)
    {
        string key = $"tile_{biome}_{variant}";
        if (Cache.TryGetValue(key, out var cached)) return cached;
        var img = MakeImg(32, 32);
        Color[] pal;
        Color fA, fB;
        switch (biome)
        {
            case "birch":
                pal = new[] { Color.FromHtml("#A2C944"), Color.FromHtml("#B2D654"), Color.FromHtml("#8FB336"), Color.FromHtml("#C8E469"), Color.FromHtml("#7C9E2B") };
                fA = Color.FromHtml("#FFF4C2"); fB = Color.FromHtml("#F97316"); break;
            case "frost":
                pal = new[] { Color.FromHtml("#DCEFF8"), Color.FromHtml("#EEF8FF"), Color.FromHtml("#C2DFEE"), Colors.White, Color.FromHtml("#A9CCE0") };
                fA = Color.FromHtml("#5CE1FF"); fB = Color.FromHtml("#93C5FD"); break;
            case "nether":
                pal = new[] { Color.FromHtml("#992822"), Color.FromHtml("#AD332B"), Color.FromHtml("#7F1E1A"), Color.FromHtml("#C44537"), Color.FromHtml("#631613") };
                fA = Color.FromHtml("#FF9F1C"); fB = Color.FromHtml("#FFD43B"); break;
            case "desert":
                pal = new[] { Color.FromHtml("#E6C27A"), Color.FromHtml("#F0D08A"), Color.FromHtml("#D4AD63"), Color.FromHtml("#F7DE9E"), Color.FromHtml("#C29A52") };
                fA = Color.FromHtml("#4ADE80"); fB = Color.FromHtml("#F59E0B"); break;
            case "mushroom":
                pal = new[] { Color.FromHtml("#7E6B8F"), Color.FromHtml("#8F7BA1"), Color.FromHtml("#6B5A7A"), Color.FromHtml("#A592B8"), Color.FromHtml("#574666") };
                fA = Color.FromHtml("#EF4444"); fB = Color.FromHtml("#E879F9"); break;
            case "jungle":
                pal = new[] { Color.FromHtml("#3A8F3E"), Color.FromHtml("#47A34B"), Color.FromHtml("#2E7832"), Color.FromHtml("#57BD5B"), Color.FromHtml("#235E26") };
                fA = Color.FromHtml("#FACC15"); fB = Color.FromHtml("#EC4899"); break;
            case "ocean":
                pal = new[] { Color.FromHtml("#2D7D8A"), Color.FromHtml("#3A92A1"), Color.FromHtml("#216672"), Color.FromHtml("#4FA9B8"), Color.FromHtml("#1A5059") };
                fA = Color.FromHtml("#67E8F9"); fB = Color.FromHtml("#FB7185"); break;
            case "mansion":
                pal = new[] { Color.FromHtml("#4E392E"), Color.FromHtml("#5C4437"), Color.FromHtml("#3D2B22"), Color.FromHtml("#6B5041"), Color.FromHtml("#2E2019") };
                fA = Color.FromHtml("#A855F7"); fB = Color.FromHtml("#CBD5E1"); break;
            case "amethyst":
                pal = new[] { Color.FromHtml("#5B3A75"), Color.FromHtml("#6E468F"), Color.FromHtml("#482C5E"), Color.FromHtml("#8A5BAD"), Color.FromHtml("#37214A") };
                fA = Color.FromHtml("#F0ABFC"); fB = Color.FromHtml("#60A5FA"); break;
            case "basalt":
                pal = new[] { Color.FromHtml("#3E3B42"), Color.FromHtml("#4D4952"), Color.FromHtml("#302D33"), Color.FromHtml("#5D5863"), Color.FromHtml("#232126") };
                fA = Color.FromHtml("#F97316"); fB = Color.FromHtml("#FDE047"); break;
            case "deepdark":
                pal = new[] { Color.FromHtml("#14282E"), Color.FromHtml("#1B363E"), Color.FromHtml("#0E1D21"), Color.FromHtml("#234650"), Color.FromHtml("#0A1518") };
                fA = Color.FromHtml("#2DD4BF"); fB = Color.FromHtml("#06B6D4"); break;
            case "bastion":
                pal = new[] { Color.FromHtml("#382B2E"), Color.FromHtml("#47373B"), Color.FromHtml("#2A2022"), Color.FromHtml("#594449"), Color.FromHtml("#1E1618") };
                fA = Color.FromHtml("#FACC15"); fB = Color.FromHtml("#F59E0B"); break;
            case "end_citadel":
                pal = new[] { Color.FromHtml("#D8D39E"), Color.FromHtml("#E6E2B0"), Color.FromHtml("#C7C18B"), Color.FromHtml("#F0ECC2"), Color.FromHtml("#B3AC76") };
                fA = Color.FromHtml("#C084FC"); fB = Color.FromHtml("#A855F7"); break;
            default:
                pal = new[] { Color.FromHtml("#5BC245"), Color.FromHtml("#68CF51"), Color.FromHtml("#4FA83C"), Color.FromHtml("#7AE05F"), Color.FromHtml("#439632") };
                fA = Color.FromHtml("#FFD43B"); fB = Color.FromHtml("#FF6B6B"); break;
        }
        FillNoise(img, 0, 0, 32, 32, pal, variant * 17 + biome.Length * 31);
        for (int i = 0; i < 6; i++)
        {
            int gx = (int)(Hash(i, variant, 77) * 28) + 2;
            int gy = (int)(Hash(variant, i, 93) * 26) + 2;
            Rect(img, gx, gy, 1, 3, pal[4]);
            Rect(img, gx + 1, gy + 1, 1, 2, pal[3]);
        }
        if (variant == 1)
        {
            Rect(img, 6, 8, 2, 4, Color.FromHtml("#2D7A22")); Rect(img, 5, 6, 4, 3, fA);
            Rect(img, 21, 19, 2, 4, Color.FromHtml("#2D7A22")); Rect(img, 20, 17, 4, 3, fB);
        }
        else if (variant == 2)
        {
            Rect(img, 10, 12, 5, 3, biome == "frost" ? Color.FromHtml("#7DD3FC") : biome == "nether" ? Color.FromHtml("#473332") : Color.FromHtml("#94A3B8"));
            Rect(img, 22, 6, 4, 3, biome == "nether" ? Color.FromHtml("#FF6B1A") : Color.FromHtml("#80909E"));
        }
        else if (variant == 3 && biome == "nether")
        {
            Rect(img, 8, 10, 2, 8, Color.FromHtml("#FF6B1A"));
            Rect(img, 10, 14, 6, 2, Color.FromHtml("#FFD43B"));
        }
        else if (variant == 3 && biome is "basalt" or "bastion")
        {
            Rect(img, 7, 10, 5, 4, biome == "bastion" ? Color.FromHtml("#FACC15") : Color.FromHtml("#F97316"));
            Rect(img, 19, 18, 6, 4, biome == "bastion" ? Color.FromHtml("#FDE047") : Color.FromHtml("#FDE047"));
        }
        else if (variant == 3 && biome is "deepdark" or "amethyst" or "end_citadel")
        {
            Rect(img, 5, 7, 4, 3, fA); Rect(img, 18, 19, 5, 3, fB);
            Rect(img, 10, 22, 6, 2, fA);
        }
        else if (variant == 2 && biome == "ocean")
        {
            Rect(img, 0, 15, 32, 2, pal[4]); Rect(img, 15, 0, 2, 32, pal[4]);
        }
        return ToTex(key, img);
    }

    public static ImageTexture GetTree(string biome)
    {
        string key = $"tree_{biome}";
        if (Cache.TryGetValue(key, out var cached)) return cached;
        var img = MakeImg(40, 48);
        Color leaf = Color.FromHtml("#3DB549"), hi = Color.FromHtml("#72EA63"), dk = Color.FromHtml("#247D30"), trunk = Color.FromHtml("#8B572A");
        if (biome == "birch") { leaf = Color.FromHtml("#EAB308"); hi = Color.FromHtml("#FDE047"); dk = Color.FromHtml("#B45309"); trunk = Color.FromHtml("#E2E8F0"); }
        else if (biome == "frost") { leaf = Color.FromHtml("#1D7874"); hi = Color.FromHtml("#E0F7FF"); dk = Color.FromHtml("#114B4F"); trunk = Color.FromHtml("#6D4C41"); }
        else if (biome == "nether") { leaf = Color.FromHtml("#DC2626"); hi = Color.FromHtml("#FF6B4A"); dk = Color.FromHtml("#7F1D1D"); trunk = Color.FromHtml("#472D30"); }
        else if (biome == "desert")
        {
            Rect(img, 10, 39, 20, 6, new Color(0, 0, 0, 0.22f));
            Box(img, 15, 8, 10, 35, Color.FromHtml("#22C55E"), Color.FromHtml("#86EFAC"), Color.FromHtml("#166534"));
            Box(img, 8, 18, 8, 10, Color.FromHtml("#22C55E"), Color.FromHtml("#86EFAC"), Color.FromHtml("#166534"));
            Box(img, 24, 14, 8, 10, Color.FromHtml("#22C55E"), Color.FromHtml("#86EFAC"), Color.FromHtml("#166534"));
            Rect(img, 17, 6, 6, 3, Color.FromHtml("#FACC15"));
            return ToTex(key, img);
        }
        else if (biome == "mushroom")
        {
            Rect(img, 8, 39, 24, 6, new Color(0, 0, 0, 0.22f));
            Box(img, 14, 22, 12, 21, Color.FromHtml("#E5D5C5"), Colors.White, Color.FromHtml("#A89583"));
            Box(img, 4, 8, 32, 16, Color.FromHtml("#DC2626"), Color.FromHtml("#F87171"), Color.FromHtml("#7F1D1D"));
            Rect(img, 9, 11, 5, 5, Colors.White); Rect(img, 22, 13, 6, 5, Colors.White); Rect(img, 16, 17, 4, 4, Colors.White);
            return ToTex(key, img);
        }
        else if (biome == "jungle") { leaf = Color.FromHtml("#16A34A"); hi = Color.FromHtml("#4ADE80"); dk = Color.FromHtml("#14532D"); trunk = Color.FromHtml("#6D4C41"); }
        else if (biome == "ocean")
        {
            Rect(img, 10, 39, 20, 6, new Color(0, 0, 0, 0.22f));
            Box(img, 11, 10, 18, 33, Color.FromHtml("#0891B2"), Color.FromHtml("#67E8F9"), Color.FromHtml("#164E63"));
            Rect(img, 14, 14, 12, 6, Color.FromHtml("#22D3EE"));
            Box(img, 14, 4, 12, 8, Color.FromHtml("#FB7185"), Color.FromHtml("#FECDD3"), Color.FromHtml("#BE123C"));
            return ToTex(key, img);
        }
        else if (biome == "mansion") { leaf = Color.FromHtml("#4C1D95"); hi = Color.FromHtml("#7C3AED"); dk = Color.FromHtml("#2E1065"); trunk = Color.FromHtml("#3E2723"); }
        else if (biome == "amethyst")
        {
            Rect(img, 8, 39, 24, 6, new Color(0, 0, 0, 0.22f));
            Box(img, 13, 6, 14, 37, Color.FromHtml("#A855F7"), Color.FromHtml("#F5D0FE"), Color.FromHtml("#581C87"));
            Box(img, 6, 18, 10, 22, Color.FromHtml("#C084FC"), Colors.White, Color.FromHtml("#6B21A8"));
            Box(img, 24, 16, 10, 24, Color.FromHtml("#E879F9"), Colors.White, Color.FromHtml("#7E22CE"));
            return ToTex(key, img);
        }
        else if (biome == "basalt")
        {
            Rect(img, 8, 39, 24, 6, new Color(0, 0, 0, 0.22f));
            Box(img, 11, 8, 18, 35, Color.FromHtml("#475569"), Color.FromHtml("#94A3B8"), Color.FromHtml("#1E293B"));
            Rect(img, 16, 12, 8, 5, Color.FromHtml("#F97316")); Rect(img, 15, 24, 10, 4, Color.FromHtml("#FDE047"));
            return ToTex(key, img);
        }
        else if (biome == "deepdark")
        {
            Rect(img, 8, 39, 24, 6, new Color(0, 0, 0, 0.22f));
            Box(img, 12, 12, 16, 31, Color.FromHtml("#0F2A30"), Color.FromHtml("#2DD4BF"), Color.FromHtml("#051013"));
            Rect(img, 16, 6, 8, 7, Color.FromHtml("#5EEAD4")); Rect(img, 14, 20, 12, 4, Color.FromHtml("#14B8A6"));
            return ToTex(key, img);
        }
        else if (biome == "bastion")
        {
            Rect(img, 8, 39, 24, 6, new Color(0, 0, 0, 0.22f));
            Box(img, 10, 8, 20, 35, Color.FromHtml("#2B2123"), Color.FromHtml("#594449"), Color.FromHtml("#171112"));
            Rect(img, 13, 12, 6, 5, Color.FromHtml("#FACC15")); Rect(img, 20, 22, 6, 5, Color.FromHtml("#F59E0B"));
            Rect(img, 12, 32, 14, 4, Color.FromHtml("#FDE047"));
            return ToTex(key, img);
        }
        else if (biome == "end_citadel")
        {
            Rect(img, 8, 39, 24, 6, new Color(0, 0, 0, 0.22f));
            Box(img, 12, 12, 16, 31, Color.FromHtml("#1E1B2E"), Color.FromHtml("#6D28D9"), Color.FromHtml("#09070F"));
            Box(img, 13, 3, 14, 14, Color.FromHtml("#E879F9"), Colors.White, Color.FromHtml("#7E22CE"));
            return ToTex(key, img);
        }
        Rect(img, 8, 39, 24, 6, new Color(0, 0, 0, 0.22f));
        Box(img, 15, 24, 10, 19, trunk, Colors.White, Color.FromHtml("#3B2313"));
        if (biome == "frost")
        {
            Box(img, 6, 21, 28, 10, leaf, hi, dk); Rect(img, 7, 22, 26, 3, hi);
            Box(img, 10, 13, 20, 10, leaf, hi, dk); Rect(img, 11, 14, 18, 3, hi);
            Box(img, 14, 5, 12, 10, leaf, hi, dk); Rect(img, 15, 6, 10, 4, hi);
        }
        else
        {
            Box(img, 4, 8, 32, 20, leaf, hi, dk);
            Box(img, 8, 2, 24, 12, leaf, hi, dk);
            FillNoise(img, 6, 10, 28, 16, new[] { leaf, leaf, hi, dk }, 42);
            Rect(img, 9, 4, 12, 4, hi);
        }
        return ToTex(key, img);
    }

    public static ImageTexture GetMob(string type)
    {
        string key = $"mob_{type}";
        if (Cache.TryGetValue(key, out var cached)) return cached;
        Image img = type switch
        {
            "slime" => BuildSlime(Color.FromHtml("#4ADE4D"), Color.FromHtml("#B6FFB3"), Color.FromHtml("#1F9D2B")),
            "slime_king" => AddCrown(BuildSlime(Color.FromHtml("#3DE37B"), Color.FromHtml("#C4FFD7"), Color.FromHtml("#138A40"))),
            "zombie" => BuildZombie(false),
            "shield_zombie" => BuildZombie(true),
            "skeleton" => BuildSkeleton(false),
            "frost_skeleton" => BuildSkeleton(true),
            "spider" => BuildSpider(),
            "creeper" => BuildCreeper(false),
            "creeper_flash" => BuildCreeper(true),
            "enderman" => BuildEnderman(),
            "witch" => BuildWitch(),
            "piglin" => BuildPiglin(),
            "blaze" => BuildBlaze(false),
            "golem" => AddCrown(BuildGolem(false)),
            "snow_golem" => BuildGolem(true),
            "ice_lord" => AddCrown(BuildBlaze(true)),
            "nether_lord" => AddCrown(BuildBlaze(false)),
            // New 10-stage mobs & bosses
            "husk" => BuildTintedHumanoid(Color.FromHtml("#D6B67C"), Color.FromHtml("#9E7B42"), Color.FromHtml("#3B2B13")),
            "pharaoh" => AddCrown(BuildTintedHumanoid(Color.FromHtml("#FACC15"), Color.FromHtml("#B45309"), Color.FromHtml("#0EA5E9"))),
            "spore_slime" => BuildSlime(Color.FromHtml("#A855F7"), Color.FromHtml("#F0ABFC"), Color.FromHtml("#581C87")),
            "mushroom_cow" => BuildMushroomMob(false),
            "mushroom_titan" => AddCrown(BuildMushroomMob(true)),
            "jungle_spider" => BuildTintedSpider(Color.FromHtml("#166534"), Color.FromHtml("#84CC16")),
            "jungle_idol" => AddCrown(BuildTintedGolem(Color.FromHtml("#22C55E"), Color.FromHtml("#14532D"), Color.FromHtml("#FACC15"))),
            "drowned" => BuildTintedHumanoid(Color.FromHtml("#0D9488"), Color.FromHtml("#164E63"), Color.FromHtml("#67E8F9")),
            "guardian" => BuildGuardian(false),
            "elder_guardian" => AddCrown(BuildGuardian(true)),
            "vindicator" => BuildTintedHumanoid(Color.FromHtml("#94A3B8"), Color.FromHtml("#334155"), Color.FromHtml("#38BDF8")),
            "evoker" => BuildTintedHumanoid(Color.FromHtml("#475569"), Color.FromHtml("#1E1B4B"), Color.FromHtml("#FACC15")),
            "arch_evoker" => AddCrown(BuildTintedHumanoid(Color.FromHtml("#6D28D9"), Color.FromHtml("#2E1065"), Color.FromHtml("#FDE047"))),
            "crystal_slime" => BuildSlime(Color.FromHtml("#E879F9"), Colors.White, Color.FromHtml("#7E22CE")),
            "amethyst_golem" => AddCrown(BuildTintedGolem(Color.FromHtml("#C084FC"), Color.FromHtml("#6B21A8"), Color.FromHtml("#FDF4FF"))),
            "magma_cube" => BuildSlime(Color.FromHtml("#EA580C"), Color.FromHtml("#FDE047"), Color.FromHtml("#7C2D12")),
            "magma_lord" => AddCrown(BuildTintedGolem(Color.FromHtml("#F97316"), Color.FromHtml("#9A3412"), Color.FromHtml("#FEF08A"))),
            "sculk_crawler" => BuildTintedSpider(Color.FromHtml("#0F2A30"), Color.FromHtml("#2DD4BF")),
            "warden" => AddCrown(BuildWarden()),
            "wither_skeleton" => BuildWitherSkeleton(),
            "piglin_king" => AddCrown(BuildPiglin()),
            "shulker" => BuildShulker(),
            "ender_dragon" => AddCrown(BuildEnderDragon()),
            _ => BuildSlime(Color.FromHtml("#4ADE4D"), Color.FromHtml("#B6FFB3"), Color.FromHtml("#1F9D2B")),
        };
        return ToTex(key, img);
    }

    private static Image BuildEmerald()
    {
        var i = MakeImg();
        Rect(i, 10, 3, 12, 26, Color.FromHtml("#0B3D1C")); Rect(i, 6, 8, 20, 16, Color.FromHtml("#0B3D1C"));
        Rect(i, 9, 7, 14, 18, Color.FromHtml("#17B950")); Rect(i, 7, 10, 18, 12, Color.FromHtml("#2EE86C"));
        Rect(i, 11, 5, 10, 22, Color.FromHtml("#2EE86C")); Rect(i, 11, 6, 7, 10, Color.FromHtml("#8CFFB0"));
        Rect(i, 11, 7, 2, 5, Colors.White); Rect(i, 18, 15, 5, 8, Color.FromHtml("#0D8B3A"));
        return i;
    }

    private static Image BuildOre()
    {
        var i = MakeImg();
        Box(i, 5, 5, 22, 22, Color.FromHtml("#7D8994"), Color.FromHtml("#AEB9C4"), Color.FromHtml("#4B555E"));
        FillNoise(i, 7, 7, 18, 18, new[] { Color.FromHtml("#6E7A85"), Color.FromHtml("#87939E"), Color.FromHtml("#5D6770") }, 13);
        foreach (var (x, y, w, h) in new[] { (9, 9, 6, 5), (18, 10, 5, 4), (12, 17, 7, 5), (20, 19, 4, 4) })
        {
            Rect(i, x, y, w, h, Color.FromHtml("#0B7B99"));
            Rect(i, x + 1, y + 1, w - 2, h - 2, Color.FromHtml("#38E8FF"));
        }
        return i;
    }

    private static Image BuildTicket()
    {
        var i = MakeImg();
        Box(i, 3, 8, 26, 16, Color.FromHtml("#FFD43B"), Color.FromHtml("#FFF3A1"), Color.FromHtml("#D98208"));
        Rect(i, 6, 11, 20, 10, Color.FromHtml("#F59E0B")); Rect(i, 13, 13, 6, 6, Color.FromHtml("#FF4D6D"));
        return i;
    }

    private static Image BuildXp()
    {
        var i = MakeImg();
        Rect(i, 10, 6, 12, 20, Color.FromHtml("#0C4A30")); Rect(i, 6, 10, 20, 12, Color.FromHtml("#0C4A30"));
        Rect(i, 9, 9, 14, 14, Color.FromHtml("#2EE86C")); Rect(i, 11, 10, 8, 8, Color.FromHtml("#A9FF70"));
        Rect(i, 12, 11, 4, 4, Colors.White);
        return i;
    }

    private static Image BuildApple()
    {
        var i = MakeImg();
        Rect(i, 15, 3, 3, 5, Color.FromHtml("#5E3818")); Rect(i, 17, 4, 4, 3, Color.FromHtml("#4ADE80"));
        Box(i, 7, 8, 18, 18, Color.FromHtml("#FFD43B"), Color.FromHtml("#FFF6A3"), Color.FromHtml("#CA8A04"));
        Rect(i, 10, 11, 6, 6, Colors.White);
        return i;
    }

    private static Image BuildCase(string id)
    {
        var (body, hi, dk, trim) = id switch
        {
            "iron" => (Color.FromHtml("#94A3B8"), Color.FromHtml("#E2E8F0"), Color.FromHtml("#475569"), Color.FromHtml("#38BDF8")),
            "diamond" => (Color.FromHtml("#22D3EE"), Color.FromHtml("#A5F3FC"), Color.FromHtml("#0E7490"), Color.FromHtml("#FFD43B")),
            "mythic" => (Color.FromHtml("#7E22CE"), Color.FromHtml("#E879F9"), Color.FromHtml("#4A044E"), Color.FromHtml("#FF4D6D")),
            _ => (Color.FromHtml("#C68B53"), Color.FromHtml("#E8B67D"), Color.FromHtml("#8A5628"), Color.FromHtml("#FFD43B")),
        };
        var i = MakeImg();
        Box(i, 4, 8, 24, 20, body, hi, dk);
        Rect(i, 4, 15, 24, 3, Out);
        Rect(i, 8, 9, 3, 18, trim); Rect(i, 21, 9, 3, 18, trim);
        Box(i, 13, 12, 6, 9, trim, Colors.White, dk);
        return i;
    }

    private static Image BuildEliteCrate()
    {
        var i = MakeImg();
        Box(i, 4, 6, 24, 22, Color.FromHtml("#FFD43B"), Color.FromHtml("#FFF9C4"), Color.FromHtml("#B45309"));
        Rect(i, 4, 15, 24, 3, Out);
        Rect(i, 9, 7, 4, 20, Color.FromHtml("#A855F7")); Rect(i, 19, 7, 4, 20, Color.FromHtml("#A855F7"));
        Box(i, 13, 12, 6, 9, Color.FromHtml("#FF4D6D"), Colors.White, Color.FromHtml("#9F1239"));
        return i;
    }

    private static Image BuildTnt(bool spark)
    {
        var i = MakeImg();
        Box(i, 3, 3, 26, 26, Color.FromHtml("#E52521"), Color.FromHtml("#FF7675"), Color.FromHtml("#991B1B"));
        Rect(i, 4, 11, 24, 10, Color.FromHtml("#F8FAFC"));
        Rect(i, 6, 13, 6, 2, Color.FromHtml("#111827")); Rect(i, 8, 15, 2, 4, Color.FromHtml("#111827"));
        Rect(i, 14, 13, 2, 6, Color.FromHtml("#111827")); Rect(i, 18, 13, 2, 6, Color.FromHtml("#111827"));
        Rect(i, 22, 13, 5, 2, Color.FromHtml("#111827")); Rect(i, 24, 15, 2, 4, Color.FromHtml("#111827"));
        if (spark) { Rect(i, 14, 0, 4, 4, Color.FromHtml("#FFD43B")); Rect(i, 12, 0, 2, 2, Color.FromHtml("#FF4D4D")); }
        return i;
    }

    private static Image BuildGoldVein()
    {
        var i = MakeImg();
        Box(i, 4, 4, 24, 24, Color.FromHtml("#7E8A96"), Color.FromHtml("#AEB9C4"), Color.FromHtml("#4B555E"));
        foreach (var (x, y, w, h) in new[] { (7, 7, 7, 6), (18, 8, 6, 5), (9, 18, 7, 6), (18, 17, 7, 7) })
        {
            Rect(i, x, y, w, h, Color.FromHtml("#B45309"));
            Rect(i, x + 1, y + 1, w - 2, h - 2, Color.FromHtml("#FFD43B"));
        }
        return i;
    }

    private static Image BuildMagnetStar()
    {
        var i = MakeImg();
        Rect(i, 12, 3, 8, 26, Out); Rect(i, 3, 12, 26, 8, Out); Rect(i, 7, 7, 18, 18, Out);
        Rect(i, 13, 5, 6, 22, Color.FromHtml("#38E8FF")); Rect(i, 5, 13, 22, 6, Color.FromHtml("#38E8FF"));
        Rect(i, 10, 10, 12, 12, Colors.White);
        return i;
    }

    private static Image BuildSword(Color col, Color frame)
    {
        var i = MakeImg();
        for (int k = 0; k < 14; k++)
        {
            int x = 10 + k, y = 20 - k;
            Rect(i, x - 1, y - 1, 5, 5, Out);
            Rect(i, x, y, 3, 3, col);
            if (k % 2 == 0) Rect(i, x, y, 1, 1, Colors.White);
        }
        Box(i, 6, 17, 10, 4, Color.FromHtml("#FFD43B"), Colors.White, Color.FromHtml("#B45309"));
        Box(i, 11, 20, 4, 9, Color.FromHtml("#8B572A"), Color.FromHtml("#C68B53"), Color.FromHtml("#5E3818"));
        Box(i, 2, 26, 5, 5, col, Colors.White, frame);
        return i;
    }

    private static Image BuildArmor(Color col, Color frame)
    {
        var i = MakeImg();
        Box(i, 4, 4, 9, 10, col, Colors.White, frame);
        Box(i, 19, 4, 9, 10, col, Colors.White, frame);
        Box(i, 8, 9, 16, 19, col, Colors.White, frame);
        Rect(i, 12, 19, 8, 3, frame);
        return i;
    }

    private static Image BuildHelmet(Color col, Color frame)
    {
        var i = MakeImg();
        Box(i, 5, 6, 22, 18, col, Colors.White, frame);
        Rect(i, 8, 16, 6, 8, Out); Rect(i, 18, 16, 6, 8, Out); Rect(i, 13, 21, 6, 4, Out);
        return i;
    }

    private static Image BuildAmulet(Color col, Color frame)
    {
        var i = MakeImg();
        Rect(i, 8, 3, 2, 10, Color.FromHtml("#FFD43B")); Rect(i, 22, 3, 2, 10, Color.FromHtml("#FFD43B"));
        Box(i, 8, 12, 16, 16, Color.FromHtml("#FFD43B"), Colors.White, Color.FromHtml("#B45309"));
        Box(i, 11, 15, 10, 10, col, Colors.White, frame);
        return i;
    }

    private static Image BuildBow()
    {
        var i = MakeImg();
        Box(i, 14, 5, 8, 22, Color.FromHtml("#B87E45"), Color.FromHtml("#E8B67D"), Color.FromHtml("#6E4422"));
        Rect(i, 22, 6, 2, 20, Colors.White);
        Rect(i, 6, 14, 18, 4, Color.FromHtml("#38E8FF"));
        Rect(i, 22, 12, 4, 8, Colors.White);
        return i;
    }

    private static Image BuildPickaxe()
    {
        var i = MakeImg();
        for (int k = 0; k < 16; k++) Rect(i, 5 + k, 24 - k, 4, 4, Color.FromHtml("#B87E45"));
        Box(i, 10, 4, 16, 6, Color.FromHtml("#38E8FF"), Colors.White, Color.FromHtml("#0284C7"));
        Box(i, 22, 8, 6, 12, Color.FromHtml("#38E8FF"), Colors.White, Color.FromHtml("#0284C7"));
        return i;
    }

    private static Image BuildLightning()
    {
        var i = MakeImg();
        Rect(i, 15, 2, 10, 8, Color.FromHtml("#FFE14D"));
        Rect(i, 11, 10, 12, 8, Color.FromHtml("#FFE14D"));
        Rect(i, 15, 18, 8, 8, Colors.White);
        Rect(i, 9, 22, 8, 8, Color.FromHtml("#FFD43B"));
        return i;
    }

    private static Image BuildFire()
    {
        var i = MakeImg();
        Box(i, 8, 8, 16, 18, Color.FromHtml("#FF5722"), Color.FromHtml("#FFD43B"), Color.FromHtml("#991B1B"));
        Rect(i, 12, 3, 8, 9, Color.FromHtml("#FF7B00"));
        Rect(i, 11, 14, 10, 10, Color.FromHtml("#FFD43B"));
        Rect(i, 13, 17, 6, 6, Colors.White);
        return i;
    }

    private static Image BuildShield()
    {
        var i = MakeImg();
        Box(i, 5, 3, 22, 16, Color.FromHtml("#38BDF8"), Color.FromHtml("#E0F2FE"), Color.FromHtml("#0284C7"));
        Box(i, 8, 17, 16, 8, Color.FromHtml("#38BDF8"), Color.FromHtml("#BAE6FD"), Color.FromHtml("#0284C7"));
        Box(i, 11, 23, 10, 6, Color.FromHtml("#0EA5E9"), Color.FromHtml("#7DD3FC"), Color.FromHtml("#0369A1"));
        Rect(i, 14, 7, 4, 16, Colors.White); Rect(i, 9, 11, 14, 4, Colors.White);
        return i;
    }

    private static Image BuildComet()
    {
        var i = MakeImg();
        Rect(i, 18, 2, 11, 7, Color.FromHtml("#FF5722"));
        Rect(i, 14, 6, 12, 8, Color.FromHtml("#FF7B00"));
        Rect(i, 11, 10, 11, 9, Color.FromHtml("#FFD43B"));
        Box(i, 4, 12, 16, 16, Color.FromHtml("#7C2D12"), Color.FromHtml("#FDBA74"), Color.FromHtml("#451A03"));
        Rect(i, 6, 15, 6, 5, Color.FromHtml("#FF7B00")); Rect(i, 12, 20, 5, 5, Color.FromHtml("#FFE14D"));
        return i;
    }

    private static Image BuildSummon()
    {
        var i = MakeImg();
        Box(i, 7, 5, 18, 16, Color.FromHtml("#22D3EE"), Colors.White, Color.FromHtml("#0E7490"));
        Rect(i, 10, 2, 12, 4, Color.FromHtml("#FFD43B"));
        Rect(i, 10, 12, 4, 3, Colors.White); Rect(i, 18, 12, 4, 3, Colors.White);
        Box(i, 9, 21, 14, 8, Color.FromHtml("#38BDF8"), Colors.White, Color.FromHtml("#0284C7"));
        return i;
    }

    private static Image BuildFrostNova()
    {
        var i = MakeImg();
        Rect(i, 14, 2, 4, 28, Color.FromHtml("#0284C7")); Rect(i, 2, 14, 28, 4, Color.FromHtml("#0284C7"));
        Box(i, 8, 8, 16, 16, Color.FromHtml("#38BDF8"), Colors.White, Color.FromHtml("#0284C7"));
        Rect(i, 12, 12, 8, 8, Colors.White);
        return i;
    }

    private static Image BuildVampirism()
    {
        var i = MakeImg();
        Box(i, 11, 4, 10, 10, Color.FromHtml("#FF4D6D"), Colors.White, Color.FromHtml("#9F1239"));
        Box(i, 6, 12, 20, 14, Color.FromHtml("#E11D48"), Color.FromHtml("#FF8FA3"), Color.FromHtml("#881337"));
        return i;
    }

    private static Image BuildBoots()
    {
        var i = MakeImg();
        Box(i, 4, 10, 10, 16, Color.FromHtml("#38E8FF"), Colors.White, Color.FromHtml("#0284C7"));
        Box(i, 18, 10, 10, 16, Color.FromHtml("#38E8FF"), Colors.White, Color.FromHtml("#0284C7"));
        return i;
    }

    private static Image BuildFish()
    {
        var i = MakeImg();
        Box(i, 6, 10, 18, 12, Color.FromHtml("#38E8FF"), Colors.White, Color.FromHtml("#0284C7"));
        Box(i, 22, 8, 6, 16, Color.FromHtml("#0EA5E9"), Colors.White, Color.FromHtml("#0369A1"));
        Rect(i, 10, 13, 3, 3, Colors.White); Rect(i, 10, 14, 2, 2, Out);
        return i;
    }

    private static Image BuildKeep()
    {
        var i = MakeImg();
        Box(i, 4, 6, 24, 22, Color.FromHtml("#B0BAC4"), Color.FromHtml("#E2E8F0"), Color.FromHtml("#64748B"));
        Rect(i, 4, 3, 6, 5, Color.FromHtml("#E2E8F0")); Rect(i, 13, 3, 6, 5, Color.FromHtml("#E2E8F0")); Rect(i, 22, 3, 6, 5, Color.FromHtml("#E2E8F0"));
        Rect(i, 12, 16, 8, 12, Color.FromHtml("#8B572A"));
        Rect(i, 8, 10, 4, 4, Color.FromHtml("#FFD43B")); Rect(i, 20, 10, 4, 4, Color.FromHtml("#FFD43B"));
        return i;
    }

    private static Image BuildFarm()
    {
        var i = MakeImg();
        Box(i, 4, 16, 24, 12, Color.FromHtml("#7A4B23"), Color.FromHtml("#A46D3D"), Color.FromHtml("#4A2C12"));
        Rect(i, 14, 17, 4, 10, Color.FromHtml("#38BDF8"));
        for (int x = 6; x < 26; x += 4) if (x < 12 || x >= 19) Rect(i, x, 8, 3, 10, Color.FromHtml("#FFE047"));
        return i;
    }

    private static Image BuildMine()
    {
        var i = MakeImg();
        Box(i, 4, 6, 24, 22, Color.FromHtml("#7D8994"), Color.FromHtml("#B0BAC4"), Color.FromHtml("#4B555E"));
        Rect(i, 10, 12, 12, 16, Color.FromHtml("#1E242B"));
        Rect(i, 8, 10, 16, 2, Color.FromHtml("#B87E45"));
        Rect(i, 6, 8, 4, 4, Color.FromHtml("#38E8FF")); Rect(i, 22, 10, 4, 4, Color.FromHtml("#38E8FF"));
        return i;
    }

    private static Image BuildSmithy()
    {
        var i = MakeImg();
        Box(i, 4, 8, 24, 20, Color.FromHtml("#64748B"), Color.FromHtml("#94A3B8"), Color.FromHtml("#334155"));
        Rect(i, 10, 12, 12, 10, Color.FromHtml("#FF7A21")); Rect(i, 12, 14, 8, 6, Color.FromHtml("#FFE047"));
        return i;
    }

    private static Image BuildEnchant()
    {
        var i = MakeImg();
        Box(i, 6, 12, 20, 16, Color.FromHtml("#4C1D95"), Color.FromHtml("#7C3AED"), Color.FromHtml("#2E1065"));
        Box(i, 10, 5, 12, 9, Color.FromHtml("#C084FC"), Colors.White, Color.FromHtml("#6B21A8"));
        Rect(i, 12, 16, 8, 8, Color.FromHtml("#38E8FF"));
        return i;
    }

    private static Image BuildVillager()
    {
        var i = MakeImg();
        Box(i, 10, 3, 12, 11, Color.FromHtml("#C68B53"), Color.FromHtml("#E8B67D"), Color.FromHtml("#8A5628"));
        Rect(i, 12, 7, 2, 2, Out); Rect(i, 18, 7, 2, 2, Out);
        Box(i, 8, 14, 16, 12, Color.FromHtml("#6D4C41"), Color.FromHtml("#8D6E63"), Color.FromHtml("#3E2723"));
        Rect(i, 10, 26, 4, 4, Color.FromHtml("#4E342E")); Rect(i, 18, 26, 4, 4, Color.FromHtml("#4E342E"));
        return i;
    }

    private static Image BuildAllyMinion()
    {
        var i = MakeImg();
        Box(i, 9, 2, 14, 12, Color.FromHtml("#38BDF8"), Colors.White, Color.FromHtml("#0284C7"));
        Rect(i, 11, 1, 10, 3, Color.FromHtml("#FFD43B"));
        Rect(i, 11, 8, 3, 2, Colors.White); Rect(i, 18, 8, 3, 2, Colors.White);
        Box(i, 8, 14, 16, 10, Color.FromHtml("#0EA5E9"), Colors.White, Color.FromHtml("#0369A1"));
        Rect(i, 13, 16, 6, 4, Color.FromHtml("#FFD43B"));
        Box(i, 9, 24, 6, 6, Color.FromHtml("#1E40AF"), Color.FromHtml("#60A5FA"), Color.FromHtml("#1E3A8A"));
        Box(i, 17, 24, 6, 6, Color.FromHtml("#1E40AF"), Color.FromHtml("#60A5FA"), Color.FromHtml("#1E3A8A"));
        Rect(i, 25, 12, 3, 10, Color.FromHtml("#7DD3FC"));
        return i;
    }

    private static Image BuildPetWolf()
    {
        var i = MakeImg();
        Box(i, 7, 15, 16, 10, Color.FromHtml("#E2E8F0"), Colors.White, Color.FromHtml("#94A3B8"));
        Rect(i, 17, 15, 3, 10, Color.FromHtml("#EF4444"));
        Box(i, 17, 7, 12, 11, Color.FromHtml("#F1F5F9"), Colors.White, Color.FromHtml("#94A3B8"));
        Rect(i, 24, 11, 2, 2, Out);
        return i;
    }

    private static Image BuildPetAllay()
    {
        var i = MakeImg();
        Box(i, 2, 11, 9, 10, Color.FromHtml("#7DD3FC"), Colors.White, Color.FromHtml("#0284C7"));
        Box(i, 21, 11, 9, 10, Color.FromHtml("#7DD3FC"), Colors.White, Color.FromHtml("#0284C7"));
        Box(i, 9, 5, 14, 13, Color.FromHtml("#38BDF8"), Colors.White, Color.FromHtml("#0284C7"));
        Rect(i, 12, 11, 2, 4, Colors.White); Rect(i, 18, 11, 2, 4, Colors.White);
        Box(i, 11, 17, 10, 10, Color.FromHtml("#0EA5E9"), Colors.White, Color.FromHtml("#0369A1"));
        Rect(i, 14, 20, 4, 4, Color.FromHtml("#2EE86C"));
        return i;
    }

    private static Image BuildPetGolem()
    {
        var i = BuildGolem(false);
        Rect(i, 13, 16, 6, 5, Color.FromHtml("#FFD43B"));
        return i;
    }

    private static Image BuildWater(int frame)
    {
        var i = MakeImg();
        FillNoise(i, 0, 0, 32, 32, new[] { Color.FromHtml("#22AEEB"), Color.FromHtml("#2CB8F5"), Color.FromHtml("#1C9CD6"), Color.FromHtml("#3BC4FF") }, 55 + frame);
        int s = frame * 6;
        for (int k = 0; k < 4; k++)
            Rect(i, (k * 9 + s) % 26, (k * 8 + 3) % 28, 7, 2, Color.FromHtml("#82E6FF"));
        return i;
    }

    private static Image BuildCobble()
    {
        var i = MakeImg();
        Rect(i, 0, 0, 32, 32, Color.FromHtml("#5F6973"));
        foreach (var (x, y, w, h) in new[] { (1, 1, 14, 10), (16, 1, 15, 8), (1, 12, 9, 9), (11, 12, 10, 10), (22, 10, 9, 11), (1, 22, 13, 9), (15, 23, 16, 8) })
            Box(i, x, y, w, h, Color.FromHtml("#A6B2BD"), Color.FromHtml("#CDD6DF"), Color.FromHtml("#727D87"), Color.FromHtml("#58626B"));
        return i;
    }

    private static Image BuildSlime(Color body, Color hi, Color dk)
    {
        var i = MakeImg();
        Box(i, 4, 8, 24, 20, body, hi, dk, Color.FromHtml("#113A16"));
        FillNoise(i, 6, 10, 20, 16, new[] { body, body, hi, dk }, 8);
        Rect(i, 7, 10, 6, 4, hi);
        Rect(i, 9, 17, 4, 4, Color.FromHtml("#113A16")); Rect(i, 19, 17, 4, 4, Color.FromHtml("#113A16"));
        return i;
    }

    private static Image BuildZombie(bool shield)
    {
        var i = MakeImg();
        Box(i, 9, 2, 14, 12, Color.FromHtml("#62B854"), Color.FromHtml("#8CE07A"), Color.FromHtml("#3D7E33"));
        Rect(i, 11, 8, 4, 2, Color.FromHtml("#112211")); Rect(i, 17, 8, 4, 2, Color.FromHtml("#112211"));
        Box(i, 8, 14, 16, 10, Color.FromHtml("#2AA6B5"), Color.FromHtml("#5CE1E6"), Color.FromHtml("#166D78"));
        Box(i, 9, 23, 6, 7, Color.FromHtml("#3F51B5"), Color.FromHtml("#6479E0"), Color.FromHtml("#232F75"));
        Box(i, 17, 23, 6, 7, Color.FromHtml("#3F51B5"), Color.FromHtml("#6479E0"), Color.FromHtml("#232F75"));
        if (shield)
        {
            Box(i, 1, 10, 10, 16, Color.FromHtml("#94A3B8"), Color.FromHtml("#E2E8F0"), Color.FromHtml("#475569"));
            Rect(i, 5, 14, 2, 8, Color.FromHtml("#FFD43B"));
            Box(i, 8, 1, 16, 6, Color.FromHtml("#CBD5E1"), Colors.White, Color.FromHtml("#64748B"));
        }
        return i;
    }

    private static Image BuildSkeleton(bool frost)
    {
        var bone = frost ? Color.FromHtml("#E0F7FF") : Color.FromHtml("#F1F5F9");
        var dk = frost ? Color.FromHtml("#7DD3FC") : Color.FromHtml("#CBD5E1");
        var eye = frost ? Color.FromHtml("#0EA5E9") : Color.FromHtml("#1E293B");
        var i = MakeImg();
        Box(i, 9, 2, 14, 12, bone, Colors.White, dk);
        Rect(i, 11, 7, 4, 3, eye); Rect(i, 17, 7, 4, 3, eye);
        Box(i, 10, 14, 12, 10, Color.FromHtml("#334155"), Color.FromHtml("#475569"), Color.FromHtml("#1E293B"));
        Rect(i, 11, 15, 10, 2, bone); Rect(i, 11, 18, 10, 2, bone);
        Box(i, 11, 24, 4, 7, bone, Colors.White, dk); Box(i, 17, 24, 4, 7, bone, Colors.White, dk);
        return i;
    }

    private static Image BuildSpider()
    {
        var i = MakeImg();
        foreach (var (x, y) in new[] { (2, 10), (2, 16), (2, 22), (24, 10), (24, 16), (24, 22) })
            Box(i, x, y, 6, 4, Color.FromHtml("#3C3236"), Color.FromHtml("#5C4D52"), Color.FromHtml("#1F191C"));
        Box(i, 7, 9, 18, 15, Color.FromHtml("#3A2E32"), Color.FromHtml("#5A4A4F"), Color.FromHtml("#241B1E"));
        Rect(i, 10, 15, 4, 3, Color.FromHtml("#FF2A2A")); Rect(i, 18, 15, 4, 3, Color.FromHtml("#FF2A2A"));
        return i;
    }

    private static Image BuildCreeper(bool flash)
    {
        var c = flash ? Colors.White : Color.FromHtml("#34CE42");
        var hi = flash ? Colors.White : Color.FromHtml("#80FF85");
        var dk = flash ? Color.FromHtml("#E5FFE5") : Color.FromHtml("#219E2D");
        var face = flash ? Color.FromHtml("#262626") : Color.FromHtml("#0E1F10");
        var i = MakeImg();
        Box(i, 9, 2, 14, 12, c, hi, dk);
        Rect(i, 11, 6, 4, 3, face); Rect(i, 17, 6, 4, 3, face); Rect(i, 14, 9, 4, 4, face);
        Box(i, 10, 14, 12, 11, c, hi, dk);
        Box(i, 8, 24, 6, 6, c, hi, dk); Box(i, 18, 24, 6, 6, c, hi, dk);
        return i;
    }

    private static Image BuildEnderman()
    {
        var i = MakeImg();
        Box(i, 10, 2, 12, 10, Color.FromHtml("#181822"), Color.FromHtml("#2E2E3E"), Colors.Black);
        Rect(i, 11, 7, 4, 2, Color.FromHtml("#E879F9")); Rect(i, 17, 7, 4, 2, Color.FromHtml("#E879F9"));
        Box(i, 11, 12, 10, 10, Color.FromHtml("#181822"), Color.FromHtml("#2E2E3E"), Colors.Black);
        Rect(i, 7, 11, 3, 14, Color.FromHtml("#181822")); Rect(i, 22, 11, 3, 14, Color.FromHtml("#181822"));
        Rect(i, 12, 22, 3, 9, Color.FromHtml("#181822")); Rect(i, 17, 22, 3, 9, Color.FromHtml("#181822"));
        return i;
    }

    private static Image BuildWitch()
    {
        var i = MakeImg();
        Rect(i, 13, 1, 6, 4, Color.FromHtml("#2E1065")); Rect(i, 6, 7, 20, 3, Color.FromHtml("#1E1B4B"));
        Rect(i, 10, 6, 12, 2, Color.FromHtml("#22C55E"));
        Box(i, 10, 9, 12, 8, Color.FromHtml("#D8B49B"), Color.FromHtml("#F0D5C2"), Color.FromHtml("#A67F68"));
        Box(i, 8, 17, 16, 12, Color.FromHtml("#581C87"), Color.FromHtml("#9333EA"), Color.FromHtml("#3B0764"));
        Rect(i, 23, 19, 4, 4, Color.FromHtml("#4ADE80"));
        return i;
    }

    private static Image BuildPiglin()
    {
        var i = MakeImg();
        Box(i, 8, 2, 16, 12, Color.FromHtml("#F3A683"), Color.FromHtml("#FFD0B5"), Color.FromHtml("#C87854"));
        Rect(i, 11, 7, 3, 2, Out); Rect(i, 18, 7, 3, 2, Out);
        Box(i, 8, 14, 16, 10, Color.FromHtml("#5D4037"), Color.FromHtml("#8D6E63"), Color.FromHtml("#3E2723"));
        Rect(i, 12, 16, 8, 3, Color.FromHtml("#FFD43B"));
        Box(i, 9, 23, 6, 7, Color.FromHtml("#4E342E"), Color.FromHtml("#6D4C41"), Color.FromHtml("#2B1B17"));
        Box(i, 17, 23, 6, 7, Color.FromHtml("#4E342E"), Color.FromHtml("#6D4C41"), Color.FromHtml("#2B1B17"));
        return i;
    }

    private static Image BuildBlaze(bool ice)
    {
        var main = ice ? Color.FromHtml("#38BDF8") : Color.FromHtml("#FFE042");
        var dk = ice ? Color.FromHtml("#0284C7") : Color.FromHtml("#F97316");
        var i = MakeImg();
        Box(i, 9, 3, 14, 11, main, Colors.White, dk);
        Rect(i, 11, 8, 3, 2, Out); Rect(i, 18, 8, 3, 2, Out);
        foreach (var (x, y) in new[] { (4, 12), (24, 11), (7, 21), (21, 20), (14, 18) })
            Box(i, x, y, 4, 8, main, Colors.White, dk);
        return i;
    }

    private static Image BuildGolem(bool snow)
    {
        var b = snow ? Color.FromHtml("#E0F2FE") : Color.FromHtml("#CFD8DC");
        var dk = snow ? Color.FromHtml("#7DD3FC") : Color.FromHtml("#78909C");
        var i = MakeImg();
        Box(i, 8, 2, 16, 12, b, Colors.White, dk);
        Rect(i, 11, 7, 3, 2, snow ? Color.FromHtml("#0284C7") : Color.FromHtml("#EF4444"));
        Rect(i, 18, 7, 3, 2, snow ? Color.FromHtml("#0284C7") : Color.FromHtml("#EF4444"));
        Box(i, 5, 13, 22, 12, b, Colors.White, dk);
        Box(i, 1, 14, 5, 13, b, Colors.White, dk); Box(i, 26, 14, 5, 13, b, Colors.White, dk);
        Box(i, 8, 24, 6, 7, b, Colors.White, dk); Box(i, 18, 24, 6, 7, b, Colors.White, dk);
        return i;
    }

    private static Image AddCrown(Image baseImg)
    {
        var i = MakeImg();
        i.BlitRect(baseImg, new Rect2I(0, 0, 32, 30), new Vector2I(0, 2));
        Rect(i, 9, 0, 14, 6, Color.FromHtml("#4A2C06"));
        Rect(i, 10, 2, 12, 3, Color.FromHtml("#FFD43B"));
        Rect(i, 15, 0, 2, 4, Color.FromHtml("#FFF59D"));
        Rect(i, 15, 3, 2, 2, Color.FromHtml("#FF2A2A"));
        return i;
    }

    private static Image BuildTintedHumanoid(Color body, Color shirt, Color eye)
    {
        var i = MakeImg();
        Box(i, 9, 3, 14, 11, body, body.Lightened(0.28f), body.Darkened(0.25f));
        Rect(i, 12, 8, 3, 2, eye); Rect(i, 17, 8, 3, 2, eye);
        Box(i, 8, 14, 16, 10, shirt, shirt.Lightened(0.22f), shirt.Darkened(0.3f));
        Box(i, 4, 14, 4, 8, body, body.Lightened(0.25f), body.Darkened(0.25f));
        Box(i, 24, 14, 4, 8, body, body.Lightened(0.25f), body.Darkened(0.25f));
        Box(i, 9, 24, 6, 7, shirt, shirt.Lightened(0.2f), shirt.Darkened(0.35f));
        Box(i, 17, 24, 6, 7, shirt, shirt.Lightened(0.2f), shirt.Darkened(0.35f));
        return i;
    }

    private static Image BuildMushroomMob(bool giant)
    {
        var i = MakeImg();
        var cap = giant ? Color.FromHtml("#9333EA") : Color.FromHtml("#DC2626");
        Box(i, 5, 3, 22, 11, cap, cap.Lightened(0.3f), cap.Darkened(0.3f));
        Rect(i, 9, 5, 4, 4, Colors.White); Rect(i, 19, 6, 5, 4, Colors.White);
        Box(i, 10, 14, 12, 11, Color.FromHtml("#E5D5C5"), Colors.White, Color.FromHtml("#9C8A78"));
        Rect(i, 12, 17, 3, 2, Out); Rect(i, 17, 17, 3, 2, Out);
        Box(i, 9, 24, 5, 7, Color.FromHtml("#C7B4A0"), Colors.White, Color.FromHtml("#8A7763"));
        Box(i, 18, 24, 5, 7, Color.FromHtml("#C7B4A0"), Colors.White, Color.FromHtml("#8A7763"));
        return i;
    }

    private static Image BuildTintedSpider(Color body, Color eye)
    {
        var i = MakeImg();
        foreach (var (x, y) in new[] { (2, 10), (2, 16), (2, 22), (24, 10), (24, 16), (24, 22) })
            Box(i, x, y, 6, 4, body, body.Lightened(0.2f), body.Darkened(0.35f));
        Box(i, 7, 9, 18, 15, body, body.Lightened(0.22f), body.Darkened(0.3f));
        Rect(i, 10, 15, 4, 3, eye); Rect(i, 18, 15, 4, 3, eye);
        return i;
    }

    private static Image BuildTintedGolem(Color body, Color shade, Color eye)
    {
        var i = MakeImg();
        Box(i, 8, 2, 16, 12, body, Colors.White, shade);
        Rect(i, 11, 7, 3, 3, eye); Rect(i, 18, 7, 3, 3, eye);
        Box(i, 5, 13, 22, 12, body, body.Lightened(0.25f), shade);
        Box(i, 1, 14, 5, 13, body, body.Lightened(0.2f), shade); Box(i, 26, 14, 5, 13, body, body.Lightened(0.2f), shade);
        Box(i, 8, 24, 6, 7, body, body.Lightened(0.2f), shade); Box(i, 18, 24, 6, 7, body, body.Lightened(0.2f), shade);
        return i;
    }

    private static Image BuildGuardian(bool elder)
    {
        var c = elder ? Color.FromHtml("#CBD5E1") : Color.FromHtml("#0891B2");
        var dk = elder ? Color.FromHtml("#475569") : Color.FromHtml("#155E75");
        var sp = elder ? Color.FromHtml("#38BDF8") : Color.FromHtml("#F97316");
        var i = MakeImg();
        Rect(i, 4, 13, 4, 6, sp); Rect(i, 24, 13, 4, 6, sp); Rect(i, 13, 3, 6, 4, sp); Rect(i, 13, 25, 6, 4, sp);
        Box(i, 7, 7, 18, 18, c, Colors.White, dk);
        Box(i, 12, 12, 8, 8, Colors.White, Colors.White, Color.FromHtml("#CBD5E1"));
        Rect(i, 14, 14, 4, 4, sp);
        return i;
    }

    private static Image BuildWarden()
    {
        var i = MakeImg();
        Rect(i, 4, 2, 5, 9, Color.FromHtml("#2DD4BF")); Rect(i, 23, 2, 5, 9, Color.FromHtml("#2DD4BF"));
        Box(i, 8, 4, 16, 11, Color.FromHtml("#0F2A30"), Color.FromHtml("#2DD4BF"), Color.FromHtml("#061317"));
        Rect(i, 10, 8, 12, 4, Color.FromHtml("#0B1A1F"));
        Box(i, 5, 14, 22, 12, Color.FromHtml("#0F2A30"), Color.FromHtml("#1B4D54"), Color.FromHtml("#051013"));
        Rect(i, 12, 17, 8, 6, Color.FromHtml("#5EEAD4"));
        Box(i, 2, 15, 4, 12, Color.FromHtml("#0F2A30"), Color.FromHtml("#2DD4BF"), Color.FromHtml("#051013"));
        Box(i, 26, 15, 4, 12, Color.FromHtml("#0F2A30"), Color.FromHtml("#2DD4BF"), Color.FromHtml("#051013"));
        Box(i, 9, 25, 5, 6, Color.FromHtml("#0F2A30"), Color.FromHtml("#1B4D54"), Color.FromHtml("#051013"));
        Box(i, 18, 25, 5, 6, Color.FromHtml("#0F2A30"), Color.FromHtml("#1B4D54"), Color.FromHtml("#051013"));
        return i;
    }

    private static Image BuildWitherSkeleton()
    {
        var i = MakeImg();
        Box(i, 9, 2, 14, 12, Color.FromHtml("#262626"), Color.FromHtml("#525252"), Colors.Black);
        Rect(i, 11, 7, 4, 3, Color.FromHtml("#C084FC")); Rect(i, 17, 7, 4, 3, Color.FromHtml("#C084FC"));
        Box(i, 10, 14, 12, 10, Color.FromHtml("#171717"), Color.FromHtml("#404040"), Colors.Black);
        Rect(i, 11, 16, 10, 2, Color.FromHtml("#525252")); Rect(i, 11, 19, 10, 2, Color.FromHtml("#525252"));
        Box(i, 11, 24, 4, 7, Color.FromHtml("#262626"), Color.FromHtml("#525252"), Colors.Black);
        Box(i, 17, 24, 4, 7, Color.FromHtml("#262626"), Color.FromHtml("#525252"), Colors.Black);
        return i;
    }

    private static Image BuildShulker()
    {
        var i = MakeImg();
        Box(i, 6, 5, 20, 10, Color.FromHtml("#9333EA"), Color.FromHtml("#E879F9"), Color.FromHtml("#581C87"));
        Box(i, 9, 12, 14, 10, Color.FromHtml("#FEF3C7"), Colors.White, Color.FromHtml("#D6D3D1"));
        Rect(i, 12, 15, 3, 3, Out); Rect(i, 17, 15, 3, 3, Out);
        Box(i, 6, 19, 20, 10, Color.FromHtml("#7E22CE"), Color.FromHtml("#C084FC"), Color.FromHtml("#4C1D95"));
        return i;
    }

    private static Image BuildEnderDragon()
    {
        var i = MakeImg();
        Rect(i, 1, 8, 8, 12, Color.FromHtml("#1E1B2E")); Rect(i, 23, 8, 8, 12, Color.FromHtml("#1E1B2E"));
        Rect(i, 2, 10, 5, 8, Color.FromHtml("#6D28D9")); Rect(i, 25, 10, 5, 8, Color.FromHtml("#6D28D9"));
        Box(i, 8, 5, 16, 14, Color.FromHtml("#18181B"), Color.FromHtml("#52525B"), Colors.Black);
        Rect(i, 10, 11, 4, 3, Color.FromHtml("#E879F9")); Rect(i, 18, 11, 4, 3, Color.FromHtml("#E879F9"));
        Rect(i, 12, 16, 8, 4, Color.FromHtml("#3F3F46"));
        Box(i, 10, 19, 12, 10, Color.FromHtml("#18181B"), Color.FromHtml("#4C1D95"), Colors.Black);
        Rect(i, 13, 21, 6, 6, Color.FromHtml("#C084FC"));
        return i;
    }

    private static Image BuildSkillIcon(string perkId)
    {
        var perk = Array.Find(GameConfig.Perks, p => p.Id == perkId);
        var spec = perk?.Spec;
        var pCol = spec != null ? Color.FromHtml(spec.PrimaryHex) : Color.FromHtml("#38BDF8");
        var aCol = spec != null ? Color.FromHtml(spec.AccentHex) : Colors.White;
        var arch = spec?.Archetype ?? AbilityArchetype.PulseNova;

        var i = MakeImg(32, 32);
        // Dark crisp framed badge background
        Box(i, 2, 2, 28, 28, pCol.Darkened(0.62f), pCol, pCol.Darkened(0.82f), Out);

        switch (arch)
        {
            case AbilityArchetype.ProjectileVolley:
                for (int k = -1; k <= 1; k++)
                {
                    int oy = k * 7;
                    Rect(i, 6, 15 + oy, 16, 3, pCol);
                    Rect(i, 20, 13 + oy, 5, 7, aCol);
                    Rect(i, 23, 15 + oy, 3, 3, Colors.White);
                }
                break;
            case AbilityArchetype.BoomerangArc:
                Box(i, 7, 7, 18, 6, pCol, Colors.White, pCol.Darkened(0.35f));
                Box(i, 19, 7, 6, 18, aCol, Colors.White, aCol.Darkened(0.35f));
                Rect(i, 10, 20, 6, 5, pCol.Lightened(0.25f));
                break;
            case AbilityArchetype.OrbitRing:
                Box(i, 12, 12, 8, 8, Colors.White, Colors.White, aCol);
                Box(i, 13, 4, 6, 6, pCol, Colors.White, pCol.Darkened(0.3f));
                Box(i, 13, 22, 6, 6, pCol, Colors.White, pCol.Darkened(0.3f));
                Box(i, 4, 13, 6, 6, aCol, Colors.White, aCol.Darkened(0.3f));
                Box(i, 22, 13, 6, 6, aCol, Colors.White, aCol.Darkened(0.3f));
                break;
            case AbilityArchetype.SkyStrike:
                Rect(i, 12, 4, 8, 18, pCol);
                Rect(i, 14, 4, 4, 18, Colors.White);
                Box(i, 7, 20, 18, 7, aCol, Colors.White, pCol.Darkened(0.35f));
                break;
            case AbilityArchetype.PulseNova:
                Box(i, 5, 5, 22, 22, pCol.Darkened(0.2f), aCol, pCol.Darkened(0.45f));
                Box(i, 9, 9, 14, 14, pCol, Colors.White, aCol.Darkened(0.2f));
                Rect(i, 13, 13, 6, 6, Colors.White);
                break;
            case AbilityArchetype.GroundZone:
                Box(i, 5, 14, 22, 12, pCol, aCol, pCol.Darkened(0.4f));
                Rect(i, 9, 17, 5, 4, aCol);
                Rect(i, 17, 19, 6, 4, Colors.White);
                Rect(i, 13, 9, 3, 4, aCol); Rect(i, 19, 7, 3, 5, pCol.Lightened(0.3f));
                break;
            case AbilityArchetype.ChainArc:
                Rect(i, 6, 6, 6, 6, aCol);
                Rect(i, 12, 10, 8, 3, pCol);
                Rect(i, 13, 13, 6, 6, Colors.White);
                Rect(i, 19, 18, 5, 3, pCol);
                Rect(i, 20, 20, 6, 6, aCol);
                break;
            case AbilityArchetype.TurretTotem:
                Box(i, 10, 15, 12, 12, pCol, Colors.White, pCol.Darkened(0.4f));
                Box(i, 8, 7, 16, 10, aCol, Colors.White, pCol.Darkened(0.3f));
                Rect(i, 14, 9, 4, 4, Colors.White);
                break;
            case AbilityArchetype.CompanionSummon:
                Box(i, 9, 6, 14, 12, pCol, Colors.White, pCol.Darkened(0.35f));
                Rect(i, 12, 11, 3, 2, aCol); Rect(i, 17, 11, 3, 2, aCol);
                Box(i, 8, 18, 16, 9, aCol, Colors.White, pCol.Darkened(0.35f));
                break;
            case AbilityArchetype.BeamSweep:
                Rect(i, 4, 11, 24, 10, pCol);
                Rect(i, 4, 13, 24, 6, aCol);
                Rect(i, 4, 15, 24, 2, Colors.White);
                Box(i, 4, 9, 7, 14, aCol, Colors.White, pCol.Darkened(0.35f));
                break;
            case AbilityArchetype.ReactiveProc:
                Box(i, 9, 7, 14, 18, pCol, aCol, pCol.Darkened(0.4f));
                Rect(i, 5, 12, 4, 3, Colors.White); Rect(i, 23, 12, 4, 3, Colors.White);
                Rect(i, 14, 4, 4, 4, aCol); Rect(i, 14, 24, 4, 4, aCol);
                break;
            default: // TacticalPassive
                Box(i, 7, 7, 18, 18, pCol, Colors.White, pCol.Darkened(0.4f));
                Rect(i, 13, 9, 6, 14, aCol);
                Rect(i, 9, 13, 14, 6, aCol);
                Rect(i, 14, 14, 4, 4, Colors.White);
                break;
        }
        return i;
    }
}
