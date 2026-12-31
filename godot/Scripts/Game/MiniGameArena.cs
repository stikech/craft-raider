using System;
using System.Collections.Generic;
using CraftBase.Core;
using CraftBase.Data;
using Godot;

namespace CraftBase.Game;

public sealed partial class MiniGameArena : Control
{
    private readonly Random _rng = new();
    private GameStore _store = null!;
    private RetroAudio _audio = null!;
    private string _mode = "mine";
    private bool _running, _holding, _finished;
    private float _t;

    // Mine state
    private int _swings = 10, _veinIdx, _combo, _mineEm, _mineOre, _mineCases;
    private float _veinHp = 40f, _barPos = 0.2f, _barDir = 1f, _barSpd = 1.25f;
    private readonly (string Name, Color Col, Color Sp, float Hp, int Ore, int Em)[] _veins =
    {
        ("Камень", Color.FromHtml("#8F99A3"), Color.FromHtml("#CBD5E1"), 40f, 5, 12),
        ("Уголь", Color.FromHtml("#5D6670"), Color.FromHtml("#1E242B"), 55f, 7, 18),
        ("Железо", Color.FromHtml("#99A3AD"), Color.FromHtml("#F3D7BC"), 70f, 10, 25),
        ("Золото", Color.FromHtml("#8F99A3"), Color.FromHtml("#FFD43B"), 85f, 14, 36),
        ("Алмаз", Color.FromHtml("#7D8A96"), Color.FromHtml("#38E8FF"), 100f, 20, 52),
        ("Изумруд", Color.FromHtml("#6E7F79"), Color.FromHtml("#2EE86C"), 120f, 28, 75),
    };

    // Fishing state
    private float _zonePos = 0.5f, _zoneVel, _fishPos = 0.5f, _fishTarget = 0.3f, _fishTimer = 0.8f, _progress = 0.32f, _timeLeft = 18f;

    // Defense state
    private float _defTime = 25f, _gateHp = 100f, _fireCd, _spawnCd = 0.5f;
    private int _defKills;
    private Vector2 _aim = new(160, 80);
    private readonly List<(string Kind, Vector2 Pos, float Hp, float MaxHp, float Spd, int Dmg)> _mobs = new();
    private readonly List<(Vector2 Pos, Vector2 Vel, float Life)> _bolts = new();

    public event Action<string>? Finished;

    public override void _Ready()
    {
        MouseFilter = MouseFilterEnum.Stop;
        CustomMinimumSize = new Vector2(300, 260);
    }

    public void StartGame(GameStore store, RetroAudio audio, string mode)
    {
        _store = store; _audio = audio; _mode = mode; _running = true; _finished = false; _holding = false; _t = 0f;
        _swings = 10; _veinIdx = 0; _combo = 0; _veinHp = _veins[0].Hp; _mineEm = 0; _mineOre = 0; _mineCases = 0; _barPos = 0.2f; _barDir = 1f; _barSpd = 1.25f;
        _zonePos = 0.5f; _zoneVel = 0f; _fishPos = 0.5f; _fishTarget = 0.3f; _progress = 0.32f; _timeLeft = 18f;
        _defTime = 25f; _gateHp = 100f; _defKills = 0; _fireCd = 0f; _spawnCd = 0.5f; _mobs.Clear(); _bolts.Clear();
    }

    public void StopAndBank()
    {
        if (!_finished && _running)
        {
            if (_mode == "mine" && (_mineEm > 0 || _mineOre > 0))
            { _store.GrantMiniGameRewards(_mineEm, _mineOre, _mineCases); }
            else if (_mode == "defense" && _defKills > 0)
            { _store.GrantMiniGameRewards(_defKills * 4, _defKills, 0); }
        }
        _running = false; _finished = true;
    }

    public override void _GuiInput(InputEvent @event)
    {
        if (!_running || _finished) return;
        bool pressed = false;
        Vector2 pos = _aim;
        if (@event is InputEventMouseButton mb && mb.ButtonIndex == MouseButton.Left)
        {
            _holding = mb.Pressed; pressed = mb.Pressed; pos = mb.Position;
        }
        else if (@event is InputEventMouseMotion mm && _holding) { _aim = mm.Position; }
        else if (@event is InputEventScreenTouch st)
        {
            _holding = st.Pressed; pressed = st.Pressed; pos = st.Position;
        }
        else if (@event is InputEventScreenDrag sd) { _aim = sd.Position; }

        if (pressed)
        {
            _aim = pos;
            if (_mode == "mine") SwingMine();
            else if (_mode == "defense") FireBolt();
        }
    }

    private void SwingMine()
    {
        _swings--;
        float d = MathF.Abs(_barPos - 0.5f);
        int mult = d < 0.08f ? 3 : d < 0.2f ? 2 : 1;
        if (mult >= 2) { _combo++; _audio.Crit(); } else { _combo = 0; _audio.Swing(); }
        float dmg = (24 + _store.State.Buildings.GetValueOrDefault("mine", 1) * 5) * mult * (1f + _combo * 0.12f);
        _veinHp -= dmg; _mineOre += mult; _mineEm += mult * 2;
        if (_veinHp <= 0f)
        {
            var v = _veins[_veinIdx]; _mineOre += v.Ore; _mineEm += v.Em; _audio.Hit();
            _veinIdx++;
            if (_veinIdx >= _veins.Length) { _mineCases = 1; FinishGame($"Все жилы разбиты! +{_mineEm}💎 +{_mineOre}⛏ +1 кейс!"); return; }
            _veinHp = _veins[_veinIdx].Hp; _barSpd = Math.Min(2.2f, 1.25f + _veinIdx * 0.16f);
        }
        if (_swings <= 0) FinishGame($"Добыча: +{_mineEm}💎 +{_mineOre}⛏");
    }

    private void FireBolt()
    {
        if (_fireCd > 0f) return;
        Vector2 o = new(Size.X / 2f, Size.Y - 46f);
        Vector2 dir = (_aim - o).Normalized();
        _bolts.Add((o, dir * 440f, 1.2f));
        _fireCd = 0.16f; _audio.Bow();
    }

    private void FinishGame(string msg)
    {
        if (_finished) return;
        _finished = true; _running = false;
        if (_mode == "mine") _store.GrantMiniGameRewards(_mineEm, _mineOre, _mineCases);
        else if (_mode == "fishing")
        {
            bool caught = _progress >= 1f;
            float sc = 1f + (_store.State.Buildings.GetValueOrDefault("keep", 1) - 1) * 0.25f;
            int em = (int)MathF.Round((caught ? 65 : 18) * sc);
            int ore = (int)MathF.Round((caught ? 14 : 3) * sc);
            int cs = caught && _rng.NextDouble() < 0.5 ? 1 : 0;
            _store.GrantMiniGameRewards(em, ore, cs);
            msg = caught ? $"Улов! +{em}💎 +{ore}⛏{(cs > 0 ? " +1 кейс!" : "")}" : $"Сорвалась! +{em}💎 +{ore}⛏";
        }
        else if (_mode == "defense")
        {
            bool won = _gateHp > 0f;
            float sc = 1f + (_store.State.Buildings.GetValueOrDefault("keep", 1) - 1) * 0.25f;
            int em = (int)MathF.Round((_defKills * 4 + (won ? 55 : 0)) * sc);
            int ore = (int)MathF.Round((_defKills + (won ? 14 : 0)) * sc);
            int cs = won ? 1 : 0;
            _store.GrantMiniGameRewards(em, ore, cs);
            msg = won ? $"База спасена! +{em}💎 +{ore}⛏ +1 кейс!" : $"Ворота пробиты! +{em}💎 +{ore}⛏";
        }
        _audio.Chest();
        Finished?.Invoke(msg);
    }

    public override void _Process(double delta)
    {
        if (!_running || _finished) return;
        float dt = Math.Min(0.05f, (float)delta);
        _t += dt;

        if (_mode == "mine")
        {
            _barPos += _barDir * _barSpd * dt;
            if (_barPos >= 1f) { _barPos = 1f; _barDir = -1f; }
            else if (_barPos <= 0f) { _barPos = 0f; _barDir = 1f; }
        }
        else if (_mode == "fishing")
        {
            _timeLeft -= dt;
            _zoneVel += (_holding ? -2.4f : 2.1f) * dt;
            _zoneVel *= MathF.Pow(0.25f, dt);
            _zonePos = Math.Clamp(_zonePos + _zoneVel * dt, 0.14f, 0.86f);
            _fishTimer -= dt;
            if (_fishTimer <= 0f) { _fishTarget = 0.12f + (float)_rng.NextDouble() * 0.76f; _fishTimer = 0.65f + (float)_rng.NextDouble() * 0.9f; }
            _fishPos += (_fishTarget - _fishPos) * dt * 2.4f;
            _progress = Math.Clamp(_progress + (MathF.Abs(_fishPos - _zonePos) <= 0.17f ? 0.34f : -0.17f) * dt, 0f, 1f);
            if (_progress >= 1f || _timeLeft <= 0f) FinishGame("");
        }
        else if (_mode == "defense")
        {
            _defTime = Math.Max(0f, _defTime - dt);
            _fireCd = Math.Max(0f, _fireCd - dt);
            if (_holding) FireBolt();
            _spawnCd -= dt;
            if (_spawnCd <= 0f)
            {
                double r = _rng.NextDouble();
                string k = r < 0.2 ? "creeper" : r < 0.5 ? "spider" : "zombie";
                float hp = k == "creeper" ? 50f : k == "spider" ? 28f : 42f;
                float spd = (k == "spider" ? 58f : k == "creeper" ? 42f : 34f) + (25f - _defTime) * 0.85f;
                _mobs.Add((k, new Vector2(24f + _rng.Next(0, Math.Max(10, (int)Size.X - 48)), -16f), hp, hp, spd, k == "creeper" ? 24 : 12));
                _spawnCd = Math.Max(0.42f, 1.05f - (25f - _defTime) * 0.025f);
            }
            for (int i = _mobs.Count - 1; i >= 0; i--)
            {
                var m = _mobs[i]; m.Pos += new Vector2(0, m.Spd * dt);
                if (m.Pos.Y >= Size.Y - 48f) { _gateHp -= m.Dmg; _mobs.RemoveAt(i); _audio.Hurt(); if (_gateHp <= 0f) { _gateHp = 0f; FinishGame(""); return; } }
                else _mobs[i] = m;
            }
            for (int i = _bolts.Count - 1; i >= 0; i--)
            {
                var b = _bolts[i]; b.Pos += b.Vel * dt; b.Life -= dt;
                if (b.Life <= 0f) { _bolts.RemoveAt(i); continue; }
                bool hit = false;
                for (int j = _mobs.Count - 1; j >= 0; j--)
                {
                    if (_mobs[j].Pos.DistanceTo(b.Pos) < 22f)
                    {
                        var m = _mobs[j]; m.Hp -= 24 + _store.State.Buildings.GetValueOrDefault("keep", 1) * 4;
                        if (m.Hp <= 0f) { _mobs.RemoveAt(j); _defKills++; _audio.Hit(); } else _mobs[j] = m;
                        hit = true; break;
                    }
                }
                if (hit) _bolts.RemoveAt(i); else _bolts[i] = b;
            }
            if (_defTime <= 0f) FinishGame("");
        }
        QueueRedraw();
    }

    public override void _Draw()
    {
        float w = Size.X, h = Size.Y;
        var font = ThemeDB.FallbackFont;
        if (_mode == "mine")
        {
            DrawRect(new Rect2(0, 0, w, h), Color.FromHtml("#2B3847"));
            var v = _veins[Math.Min(_veinIdx, _veins.Length - 1)];
            DrawString(font, new Vector2(12, 22), $"Удары: {_swings}   Комбо: ×{_combo}", HorizontalAlignment.Left, -1, 14, Colors.White);
            float bx = w / 2f - 48f, by = h * 0.42f - 48f;
            DrawRect(new Rect2(bx - 4, by - 4, 104, 104), Color.FromHtml("#24170E"));
            DrawRect(new Rect2(bx, by, 96, 96), v.Col);
            DrawRect(new Rect2(bx + 18, by + 20, 20, 14), v.Sp); DrawRect(new Rect2(bx + 54, by + 56, 22, 16), v.Sp);
            DrawString(font, new Vector2(bx, by - 10), v.Name, HorizontalAlignment.Center, 96, 14, Colors.White);
            DrawRect(new Rect2(w / 2f - 52, by + 106, 104, 12), Color.FromHtml("#1E242B"));
            DrawRect(new Rect2(w / 2f - 50, by + 108, 100 * Math.Clamp(_veinHp / v.Hp, 0f, 1f), 8), Color.FromHtml("#2EE86C"));
            float barW = w - 40f, barX = 20f, barY = h - 42f;
            DrawRect(new Rect2(barX, barY, barW, 20), Color.FromHtml("#EF5350"));
            DrawRect(new Rect2(barX + barW * 0.3f, barY, barW * 0.4f, 20), Color.FromHtml("#4ADE80"));
            DrawRect(new Rect2(barX + barW * 0.42f, barY, barW * 0.16f, 20), Color.FromHtml("#FFE14D"));
            DrawRect(new Rect2(barX + barW * _barPos - 4, barY - 4, 8, 28), Colors.White);
        }
        else if (_mode == "fishing")
        {
            DrawRect(new Rect2(0, 0, w, h), Color.FromHtml("#29B6F6"));
            DrawRect(new Rect2(0, 0, 52, h), Color.FromHtml("#63C74D"));
            DrawString(font, new Vector2(66, 26), $"Время: {Math.Max(0, (int)MathF.Ceiling(_timeLeft))}с", HorizontalAlignment.Left, -1, 14, Colors.White);
            float tx = w * 0.56f, ty = 38f, tw = 46f, th = h - 62f;
            DrawRect(new Rect2(tx - 4, ty - 4, tw + 8, th + 8), Color.FromHtml("#24170E"));
            DrawRect(new Rect2(tx, ty, tw, th), Color.FromHtml("#0D4761"));
            float zh = th * 0.28f;
            DrawRect(new Rect2(tx + 3, ty + th * _zonePos - zh / 2f, tw - 6, zh), Color.FromHtml("#2EE86C"));
            DrawTextureRect(PixelArtFactory.Get("fish"), new Rect2(tx + 6, ty + th * _fishPos - 16, 34, 32), false);
            float px = tx + tw + 18f;
            DrawRect(new Rect2(px, ty, 18, th), Color.FromHtml("#1E293B"));
            DrawRect(new Rect2(px, ty + th * (1f - _progress), 18, th * _progress), _progress > 0.7f ? Color.FromHtml("#FFE14D") : Color.FromHtml("#2EE86C"));
        }
        else
        {
            DrawRect(new Rect2(0, 0, w, h), Color.FromHtml("#63C74D"));
            DrawRect(new Rect2(0, h - 46, w, 46), Color.FromHtml("#8F99A3"));
            DrawTextureRect(PixelArtFactory.Get("keep"), new Rect2(w / 2f - 22, h - 54, 44, 44), false);
            foreach (var m in _mobs) DrawTextureRect(PixelArtFactory.GetMob(m.Kind), new Rect2(m.Pos - new Vector2(18, 18), new Vector2(36, 36)), false);
            foreach (var b in _bolts) DrawCircle(b.Pos, 5f, Color.FromHtml("#38E8FF"));
            DrawString(font, new Vector2(12, 22), $"Время: {(int)MathF.Ceiling(_defTime)}с   Убито: {_defKills}   Ворота: {(int)_gateHp}", HorizontalAlignment.Left, -1, 13, Colors.White);
        }
    }
}
