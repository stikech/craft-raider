using System;
using System.Collections.Generic;
using CraftBase.Core;
using CraftBase.Data;
using Godot;

namespace CraftBase.Game;

public sealed partial class BaseIslandView : Control
{
    private readonly List<(Vector2 Pos, Vector2 Vel, float Life, Color Col, float Size)> _particles = new();
    private readonly List<(Vector2 Pos, string Text, Color Col, float Life)> _floaters = new();
    private readonly Random _rng = new();

    private GameStore? _store;
    private RetroAudio? _audio;
    private float _t;
    private Vector2 _vilPos = new(0.5f, 0.62f);
    private Vector2 _vilTarget = new(0.28f, 0.66f);
    private float _vilWait = 0.6f;

    public event Action<long, long>? Collected;

    public void Setup(GameStore store, RetroAudio audio)
    {
        _store = store;
        _audio = audio;
    }

    public override void _Ready()
    {
        MouseFilter = MouseFilterEnum.Stop;
        CustomMinimumSize = new Vector2(0, 224);
    }

    public override void _GuiInput(InputEvent @event)
    {
        if (_store == null) return;
        if (@event is InputEventMouseButton mb && mb.Pressed && mb.ButtonIndex == MouseButton.Left)
        {
            HandleTap(mb.Position);
        }
        else if (@event is InputEventScreenTouch st && st.Pressed)
        {
            HandleTap(st.Position);
        }
    }

    private void HandleTap(Vector2 pos)
    {
        if (_store == null) return;
        var (em, ore) = _store.CollectStored();
        if (em > 0 || ore > 0)
        {
            _audio?.Emerald();
            if (em > 0) _floaters.Add((pos + new Vector2(-18, -8), $"+{GameConfig.FormatNum(em)} изумр.", Color.FromHtml("#7CFF9B"), 1.0f));
            if (ore > 0) _floaters.Add((pos + new Vector2(18, -26), $"+{GameConfig.FormatNum(ore)} руда", Color.FromHtml("#82F2FF"), 1.0f));
            for (int i = 0; i < 12; i++) SpawnParticle(pos, i % 2 == 0 ? Color.FromHtml("#2EE86C") : Color.FromHtml("#FFD43B"));
            Collected?.Invoke(em, ore);
        }
        else
        {
            _audio?.Click();
            for (int i = 0; i < 5; i++) SpawnParticle(pos, Color.FromHtml("#FFE27A"));
        }
    }

    private void SpawnParticle(Vector2 pos, Color col)
    {
        float a = (float)(_rng.NextDouble() * MathF.Tau);
        float s = 30f + (float)_rng.NextDouble() * 55f;
        _particles.Add((pos, new Vector2(MathF.Cos(a) * s, MathF.Sin(a) * s - 28f), 0.65f, col, 5f));
    }

    public override void _Process(double delta)
    {
        float dt = (float)delta;
        _t += dt;

        // Villager patrol
        if (_vilWait > 0f)
        {
            _vilWait -= dt;
            if (_vilWait <= 0f)
            {
                Vector2[] spots = { new(0.26f, 0.65f), new(0.5f, 0.61f), new(0.74f, 0.65f), new(0.48f, 0.75f) };
                _vilTarget = spots[_rng.Next(spots.Length)];
            }
        }
        else
        {
            Vector2 d = _vilTarget - _vilPos;
            if (d.Length() < 0.015f) _vilWait = 1.0f + (float)_rng.NextDouble() * 1.4f;
            else _vilPos += d.Normalized() * 0.11f * dt;
        }

        // Smithy smoke
        if (_store != null && _rng.NextDouble() < dt * 4.0)
        {
            _particles.Add((new Vector2(Size.X * 0.78f, Size.Y * 0.44f), new Vector2(10f, -24f), 0.9f, new Color(0.92f, 0.95f, 0.98f, 0.8f), 6f));
        }

        for (int i = _particles.Count - 1; i >= 0; i--)
        {
            var p = _particles[i];
            p.Life -= dt;
            if (p.Life <= 0f) { _particles.RemoveAt(i); continue; }
            p.Pos += p.Vel * dt;
            _particles[i] = p;
        }
        for (int i = _floaters.Count - 1; i >= 0; i--)
        {
            var f = _floaters[i];
            f.Life -= dt;
            if (f.Life <= 0f) { _floaters.RemoveAt(i); continue; }
            f.Pos += new Vector2(0, -34f * dt);
            _floaters[i] = f;
        }

        QueueRedraw();
    }

    public override void _Draw()
    {
        float w = Size.X;
        float h = Size.Y;
        if (w < 10 || h < 10) return;

        // Sky
        float skyH = h * 0.28f;
        DrawRect(new Rect2(0, 0, w, skyH), Color.FromHtml("#4FC3F7"));
        DrawRect(new Rect2(0, skyH * 0.5f, w, skyH * 0.5f), Color.FromHtml("#8BE0FF"));

        // Sun & clouds
        DrawRect(new Rect2(w - 58, 18 + MathF.Sin(_t) * 2f, 30, 30), Color.FromHtml("#FFE44D"));
        float cx1 = ((_t * 14f) % (w + 90f)) - 50f;
        DrawRect(new Rect2(cx1, 16, 46, 12), new Color(1, 1, 1, 0.9f));
        DrawRect(new Rect2(cx1 + 10, 10, 26, 8), new Color(1, 1, 1, 0.9f));

        // Animated water
        var wt = PixelArtFactory.Get(((int)(_t * 2f) % 2) == 0 ? "water0" : "water1");
        for (float y = skyH; y < h; y += 32)
            for (float x = 0; x < w; x += 32)
                DrawTextureRect(wt, new Rect2(x, y, 32, 32), false);

        // Island cliff & grass
        float ix = 16, iy = h * 0.31f, iw = w - 32, ih = h * 0.58f;
        DrawRect(new Rect2(ix - 3, iy + ih - 4, iw + 6, 18), Color.FromHtml("#2B1D12"));
        DrawRect(new Rect2(ix, iy + ih - 2, iw, 12), Color.FromHtml("#8B572A"));
        DrawRect(new Rect2(ix - 3, iy - 3, iw + 6, ih + 3), Color.FromHtml("#2B1D12"));

        for (float ty = 0; ty < ih; ty += 32)
            for (float tx = 0; tx < iw; tx += 32)
            {
                int v = Math.Abs(((int)(tx * 3 + ty * 7)) >> 5) % 4;
                float dw = Math.Min(32, iw - tx);
                float dh = Math.Min(32, ih - ty);
                DrawTextureRect(PixelArtFactory.GetBiomeTile("meadow", v), new Rect2(ix + tx, iy + ty, dw, dh), false);
            }

        // Cobble crossroad
        var cobble = PixelArtFactory.Get("cobble");
        for (float px = ix + 16; px < ix + iw - 24; px += 22)
            DrawTextureRect(cobble, new Rect2(px, iy + ih * 0.54f, 22, 22), false);

        // Trees
        var tree = PixelArtFactory.GetTree("meadow");
        DrawTextureRect(tree, new Rect2(ix + 4, iy - 18, 36, 44), false);
        DrawTextureRect(tree, new Rect2(ix + iw - 40, iy - 16, 36, 44), false);

        int keepLv = _store?.State.Buildings.GetValueOrDefault("keep", 1) ?? 1;
        int enchantLv = _store?.State.Buildings.GetValueOrDefault("enchant", 0) ?? 0;

        // Buildings
        if (enchantLv > 0) DrawTextureRect(PixelArtFactory.Get("enchant"), new Rect2(w * 0.22f - 24, h * 0.48f - 28, 48, 48), false);
        DrawTextureRect(PixelArtFactory.Get("smithy"), new Rect2(w * 0.78f - 26, h * 0.48f - 26, 52, 52), false);

        // Keep evolves tint with level
        var keepCol = keepLv >= 6 ? Color.FromHtml("#38E8FF") : keepLv >= 4 ? Color.FromHtml("#FFD43B") : keepLv >= 2 ? Color.FromHtml("#CFD8DC") : Color.FromHtml("#C68B53");
        float kx = w * 0.5f, ky = h * 0.44f;
        DrawRect(new Rect2(kx - 34, ky - 32, 68, 54), Color.FromHtml("#2B1D12"));
        DrawRect(new Rect2(kx - 31, ky - 29, 62, 48), keepCol);
        DrawRect(new Rect2(kx - 10, ky - 4, 20, 23), Color.FromHtml("#5E3818"));
        DrawRect(new Rect2(kx - 24, ky - 22, 9, 10), Color.FromHtml("#FFF59D"));
        DrawRect(new Rect2(kx + 15, ky - 22, 9, 10), Color.FromHtml("#FFF59D"));
        DrawRect(new Rect2(kx - 1, ky - 56, 3, 24), Color.FromHtml("#5D4037"));
        DrawRect(new Rect2(kx + 2, ky - 56, 16, 10), Color.FromHtml("#2EE86C"));

        DrawTextureRect(PixelArtFactory.Get("farm"), new Rect2(w * 0.25f - 28, h * 0.72f - 22, 56, 48), false);
        DrawTextureRect(PixelArtFactory.Get("mine"), new Rect2(w * 0.75f - 26, h * 0.72f - 26, 52, 52), false);

        // Villager
        float vx = w * _vilPos.X, vy = h * _vilPos.Y;
        float hop = _vilWait > 0f ? 0f : MathF.Abs(MathF.Sin(_t * 10f)) * 3f;
        DrawTextureRect(PixelArtFactory.Get("villager"), new Rect2(vx - 15, vy - 20 - hop, 30, 30), false);

        // Harvest bubbles
        var font = ThemeDB.FallbackFont;
        if (_store != null)
        {
            long em = (long)Math.Floor(_store.State.StoredEmeralds);
            long ore = (long)Math.Floor(_store.State.StoredOre);
            if (em >= 1) DrawBubble(font, new Vector2(w * 0.25f, h * 0.56f), $"+{GameConfig.FormatNum(em)}", Color.FromHtml("#8BFFB0"));
            if (ore >= 1) DrawBubble(font, new Vector2(w * 0.75f, h * 0.55f), $"+{GameConfig.FormatNum(ore)}", Color.FromHtml("#8CF3FF"));
        }

        // Particles & floaters
        foreach (var p in _particles)
            DrawRect(new Rect2(p.Pos.X - p.Size / 2, p.Pos.Y - p.Size / 2, p.Size, p.Size), p.Col);
        foreach (var f in _floaters)
            DrawString(font, f.Pos, f.Text, HorizontalAlignment.Center, -1, 13, f.Col);
    }

    private void DrawBubble(Font font, Vector2 center, string text, Color bg)
    {
        float bob = MathF.Sin(_t * 3.8f + center.X * 0.05f) * 3f;
        var pos = new Vector2(center.X, center.Y + bob);
        DrawRect(new Rect2(pos.X - 28, pos.Y - 12, 56, 22), Color.FromHtml("#2B1D12"));
        DrawRect(new Rect2(pos.X - 26, pos.Y - 10, 52, 18), bg);
        DrawString(font, pos + new Vector2(-24, 5), text, HorizontalAlignment.Center, 48, 12, Color.FromHtml("#2B1D12"));
    }
}
