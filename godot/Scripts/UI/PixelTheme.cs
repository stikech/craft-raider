using Godot;

namespace CraftBase.UI;

public static class PixelTheme
{
    public static readonly Color WoodOut = Color.FromHtml("#2B1D12");
    public static readonly Color Cream = Color.FromHtml("#F6ECD6");
    public static readonly Color Oak = Color.FromHtml("#C68B53");
    public static readonly Color OakDark = Color.FromHtml("#8B572A");
    public static readonly Color Emerald = Color.FromHtml("#24D25E");
    public static readonly Color Gold = Color.FromHtml("#FFD43B");
    public static readonly Color Diamond = Color.FromHtml("#38BDF8");
    public static readonly Color Danger = Color.FromHtml("#FF5252");

    public static StyleBoxFlat Box(Color bg, Color border, int borderW = 3, int radius = 7, int padH = 8, int padV = 6)
    {
        return new StyleBoxFlat
        {
            BgColor = bg,
            BorderColor = border,
            BorderWidthLeft = borderW,
            BorderWidthRight = borderW,
            BorderWidthTop = borderW,
            BorderWidthBottom = borderW + 2,
            CornerRadiusTopLeft = radius,
            CornerRadiusTopRight = radius,
            CornerRadiusBottomLeft = radius,
            CornerRadiusBottomRight = radius,
            ContentMarginLeft = padH,
            ContentMarginRight = padH,
            ContentMarginTop = padV,
            ContentMarginBottom = padV,
        };
    }

    public static Button MakeBtn(string text, Color bg, Color textColor, int fontSize = 13, int minH = 38)
    {
        var btn = new Button
        {
            Text = text,
            CustomMinimumSize = new Vector2(0, minH),
            FocusMode = Control.FocusModeEnum.None,
        };
        btn.AddThemeStyleboxOverride("normal", Box(bg, WoodOut, 2, 7, 8, 5));
        btn.AddThemeStyleboxOverride("hover", Box(bg.Lightened(0.08f), WoodOut, 2, 7, 8, 5));
        btn.AddThemeStyleboxOverride("pressed", Box(bg.Darkened(0.12f), WoodOut, 2, 7, 8, 5));
        btn.AddThemeStyleboxOverride("disabled", Box(Color.FromHtml("#A6A9AE"), WoodOut, 2, 7, 8, 5));
        btn.AddThemeColorOverride("font_color", textColor);
        btn.AddThemeColorOverride("font_hover_color", textColor);
        btn.AddThemeColorOverride("font_pressed_color", textColor);
        btn.AddThemeColorOverride("font_disabled_color", Color.FromHtml("#EAECEE"));
        btn.AddThemeFontSizeOverride("font_size", fontSize);
        return btn;
    }

    public static Label MakeLabel(string text, int fontSize = 13, Color? col = null, HorizontalAlignment align = HorizontalAlignment.Left)
    {
        var lbl = new Label
        {
            Text = text,
            HorizontalAlignment = align,
            AutowrapMode = TextServer.AutowrapMode.WordSmart,
        };
        lbl.AddThemeFontSizeOverride("font_size", fontSize);
        lbl.AddThemeColorOverride("font_color", col ?? WoodOut);
        return lbl;
    }

    public static PanelContainer MakeCard(Color bg, Color? border = null, int pad = 8)
    {
        var p = new PanelContainer();
        p.AddThemeStyleboxOverride("panel", Box(bg, border ?? WoodOut, 3, 8, pad, pad));
        return p;
    }

    public static TextureRect MakeIcon(string name, int size = 24)
    {
        var tr = new TextureRect
        {
            Texture = Core.PixelArtFactory.Get(name),
            CustomMinimumSize = new Vector2(size, size),
            ExpandMode = TextureRect.ExpandModeEnum.IgnoreSize,
            StretchMode = TextureRect.StretchModeEnum.KeepAspectCentered,
            TextureFilter = CanvasItem.TextureFilterEnum.Nearest,
        };
        return tr;
    }
}
