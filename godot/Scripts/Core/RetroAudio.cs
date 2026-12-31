using System;
using System.Collections.Generic;
using Godot;

namespace CraftBase.Core;

public sealed partial class RetroAudio : Node
{
    private readonly List<AudioStreamPlayer> _players = new();
    private readonly Dictionary<string, AudioStreamWav> _cache = new();
    private int _nextIdx;
    public bool Muted { get; set; }

    public override void _Ready()
    {
        for (int i = 0; i < 6; i++)
        {
            var p = new AudioStreamPlayer();
            AddChild(p);
            _players.Add(p);
        }
    }

    private AudioStreamWav GetTone(string key, float f0, float f1, float dur, int wave = 0, float vol = 0.25f)
    {
        if (_cache.TryGetValue(key, out var cached)) return cached;
        const int rate = 22050;
        int samples = Math.Max(64, (int)(rate * dur));
        var data = new byte[samples * 2];
        double phase = 0.0;
        for (int i = 0; i < samples; i++)
        {
            float t = (float)i / samples;
            float freq = f0 + (f1 - f0) * t;
            phase += freq / rate;
            float frac = (float)(phase - Math.Floor(phase));
            float s = wave switch
            {
                0 => frac < 0.5f ? 1f : -1f,          // square
                1 => MathF.Abs(frac * 4f - 2f) - 1f,  // triangle
                _ => MathF.Sin(frac * MathF.Tau),     // sine
            };
            float env = 1f - t;
            short sample = (short)(Math.Clamp(s * env * vol, -1f, 1f) * 32000);
            data[i * 2] = (byte)(sample & 0xFF);
            data[i * 2 + 1] = (byte)((sample >> 8) & 0xFF);
        }
        var wav = new AudioStreamWav
        {
            Format = AudioStreamWav.FormatEnum.Format16Bits,
            MixRate = rate,
            Stereo = false,
            Data = data,
        };
        _cache[key] = wav;
        return wav;
    }

    private void Play(string key, float f0, float f1, float dur, int wave = 0, float vol = 0.22f)
    {
        if (Muted || _players.Count == 0) return;
        var p = _players[_nextIdx++ % _players.Count];
        p.Stream = GetTone(key, f0, f1, dur, wave, vol);
        p.Play();
    }

    public void Click() => Play("click", 440, 560, 0.05f, 0, 0.14f);
    public void Tick() => Play("tick", 780, 540, 0.03f, 1, 0.12f);
    public void Swing() => Play("swing", 240, 110, 0.07f, 1, 0.18f);
    public void Hit() => Play("hit", 170, 75, 0.06f, 0, 0.18f);
    public void Crit() => Play("crit", 560, 820, 0.09f, 0, 0.2f);
    public void Xp() => Play("xp", 560, 780, 0.06f, 2, 0.12f);
    public void Emerald() => Play("emerald", 660, 1120, 0.11f, 1, 0.2f);
    public void Bow() => Play("bow", 380, 180, 0.08f, 1, 0.16f);
    public void Dash() => Play("dash", 540, 190, 0.13f, 1, 0.22f);
    public void Fury() => Play("fury", 330, 680, 0.22f, 0, 0.22f);
    public void BossHorn() => Play("horn", 130, 110, 0.38f, 0, 0.26f);
    public void Boom() => Play("boom", 130, 38, 0.28f, 0, 0.3f);
    public void LevelUp() => Play("lvl", 440, 880, 0.22f, 0, 0.2f);
    public void Chest() => Play("chest", 523, 1046, 0.24f, 1, 0.24f);
    public void Legendary() => Play("leg", 523, 1318, 0.32f, 1, 0.26f);
    public void Hurt() => Play("hurt", 190, 85, 0.11f, 0, 0.24f);
    public void Victory() => Play("win", 523, 1046, 0.36f, 0, 0.24f);
    public void ShieldBreak() => Play("shbrk", 620, 260, 0.15f, 1, 0.22f);
    public void Freeze() => Play("frz", 980, 1480, 0.14f, 2, 0.2f);
    public void Summon() => Play("sum", 330, 659, 0.18f, 1, 0.2f);
    public void QuestClaim() => Play("qst", 587, 1174, 0.22f, 1, 0.22f);
}
