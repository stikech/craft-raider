using System;
using System.Collections.Generic;
using Godot;

namespace CraftBase.Core;

public sealed partial class RetroAudio : Node
{
    private readonly List<AudioStreamPlayer> _players = new();
    private readonly Dictionary<string, AudioStreamWav> _cache = new();
    private AudioStreamPlayer _musicPlayer = null!;
    private AudioStreamWav? _menuMusic;
    private AudioStreamWav? _battleMusic;
    private string _currentTrack = "menu";
    private int _nextIdx;
    private bool _muted;

    public bool Muted
    {
        get => _muted;
        set
        {
            _muted = value;
            if (_musicPlayer == null) return;
            if (_muted)
            {
                _musicPlayer.Stop();
            }
            else if (!string.IsNullOrEmpty(_currentTrack))
            {
                StartTrack(_currentTrack, force: true);
            }
        }
    }

    public override void _Ready()
    {
        for (int i = 0; i < 8; i++)
        {
            var p = new AudioStreamPlayer();
            AddChild(p);
            _players.Add(p);
        }

        _musicPlayer = new AudioStreamPlayer
        {
            VolumeDb = -4.0f,
        };
        AddChild(_musicPlayer);

        if (!_muted)
            PlayMenuMusic();
    }

    public void PlayMenuMusic() => StartTrack("menu", force: false);
    public void PlayBattleMusic() => StartTrack("battle", force: false);

    public void StopMusic()
    {
        _currentTrack = "";
        _musicPlayer?.Stop();
    }

    private void StartTrack(string track, bool force)
    {
        if (_musicPlayer == null) return;
        if (!force && _currentTrack == track && _musicPlayer.Playing) return;
        _currentTrack = track;
        if (_muted) return;

        AudioStreamWav stream = track == "battle"
            ? (_battleMusic ??= BuildBattleMusic())
            : (_menuMusic ??= BuildMenuMusic());

        _musicPlayer.Stream = stream;
        _musicPlayer.Play();
    }

    private static float SampleWave(float phaseFrac, int wave)
    {
        return wave switch
        {
            0 => phaseFrac < 0.5f ? 1f : -1f,          // square
            1 => MathF.Abs(phaseFrac * 4f - 2f) - 1f,  // triangle
            2 => MathF.Sin(phaseFrac * MathF.Tau),     // sine
            3 => phaseFrac < 0.25f ? 1f : -1f,         // 25% pulse
            _ => MathF.Sin(phaseFrac * MathF.Tau),
        };
    }

    private static byte[] ToPcm16(float[] buf)
    {
        var data = new byte[buf.Length * 2];
        for (int i = 0; i < buf.Length; i++)
        {
            short sample = (short)(Math.Clamp(buf[i], -1f, 1f) * 32000f);
            data[i * 2] = (byte)(sample & 0xFF);
            data[i * 2 + 1] = (byte)((sample >> 8) & 0xFF);
        }
        return data;
    }

    private static void AddNoteToBuffer(float[] buf, int rate, float freq, float startSec, float durSec, int wave, float vol, float decay = 3.2f)
    {
        int start = Math.Max(0, (int)(startSec * rate));
        int len = Math.Max(16, (int)(durSec * rate));
        int end = Math.Min(buf.Length, start + len);
        double phase = 0.0;
        for (int i = start; i < end; i++)
        {
            float t = (float)(i - start) / len;
            phase += freq / rate;
            float frac = (float)(phase - Math.Floor(phase));
            float env = MathF.Min(1f, t * 40f) * MathF.Exp(-t * decay) * (1f - t * 0.25f);
            buf[i] += SampleWave(frac, wave) * env * vol;
        }
    }

    private static void AddBellNote(float[] buf, int rate, float freq, float startSec, float durSec, float vol)
    {
        int start = Math.Max(0, (int)(startSec * rate));
        int len = Math.Max(16, (int)(durSec * rate));
        int end = Math.Min(buf.Length, start + len);
        double phase = 0.0;
        for (int i = start; i < end; i++)
        {
            float t = (float)(i - start) / len;
            phase += freq / rate;
            float frac = (float)(phase - Math.Floor(phase));
            float s = SampleWave(frac, 1) * 0.62f + SampleWave(frac, 2) * 0.38f;
            float env = MathF.Min(1f, t * 48f) * MathF.Exp(-t * 2.8f) * (1f - MathF.Pow(t, 4f));
            buf[i] += s * env * vol;
        }
    }

    private static void AddKick(float[] buf, int rate, float startSec, float vol)
    {
        int start = Math.Max(0, (int)(startSec * rate));
        int len = (int)(0.11f * rate);
        int end = Math.Min(buf.Length, start + len);
        double phase = 0.0;
        for (int i = start; i < end; i++)
        {
            float t = (float)(i - start) / len;
            float freq = 148f * MathF.Exp(-t * 14f) + 42f;
            phase += freq / rate;
            float env = MathF.Exp(-t * 11f);
            buf[i] += MathF.Sin((float)phase * MathF.Tau) * env * vol;
        }
    }

    private static void AddNoiseHit(float[] buf, int rate, float startSec, float durSec, float vol, int seed, float decay)
    {
        int start = Math.Max(0, (int)(startSec * rate));
        int len = Math.Max(16, (int)(durSec * rate));
        int end = Math.Min(buf.Length, start + len);
        uint state = (uint)(seed * 1103515245 + 12345);
        for (int i = start; i < end; i++)
        {
            state = unchecked(state * 1664525u + 1013904223u);
            float n = ((state >> 16) / 32768f) - 1f;
            float t = (float)(i - start) / len;
            buf[i] += n * MathF.Exp(-t * decay) * vol;
        }
    }

    private static float NoteHz(int midi) => 440f * MathF.Pow(2f, (midi - 69) / 12f);

    // «Солнечный Остров» — warm C Major / A minor cozy Minecraft-style menu loop (~104 BPM, 16 bars)
    private static AudioStreamWav BuildMenuMusic()
    {
        const int rate = 22050;
        const float bpm = 104f;
        const float beat = 60f / bpm;
        const float bar = beat * 4f;
        const int bars = 16;
        float totalDur = bar * bars;
        int totalSamples = (int)(totalDur * rate);
        var buf = new float[totalSamples];

        // Progression: C, G, Am, F, C, G, Dm, G (repeated twice with elevated melody in second half)
        int[] bassRoots = { 48, 43, 45, 41, 48, 43, 50, 43, 48, 43, 45, 41, 48, 43, 50, 43 };
        int[][] chords =
        {
            new[] { 60, 64, 67 }, new[] { 55, 59, 62 }, new[] { 57, 60, 64 }, new[] { 53, 57, 60 },
            new[] { 60, 64, 67 }, new[] { 55, 59, 62 }, new[] { 50, 53, 57 }, new[] { 55, 59, 62 },
        };

        int[][] melodyA =
        {
            new[] { 72, 0, 76, 79 }, new[] { 74, 0, 71, 67 }, new[] { 72, 0, 69, 72 }, new[] { 77, 76, 74, 72 },
            new[] { 76, 0, 79, 81 }, new[] { 79, 76, 74, 0 }, new[] { 74, 76, 77, 74 }, new[] { 71, 0, 67, 74 },
        };
        int[][] melodyB =
        {
            new[] { 79, 0, 81, 84 }, new[] { 83, 81, 79, 74 }, new[] { 81, 0, 79, 76 }, new[] { 77, 79, 81, 77 },
            new[] { 84, 83, 81, 79 }, new[] { 79, 76, 74, 79 }, new[] { 77, 74, 76, 79 }, new[] { 76, 74, 72, 0 },
        };

        for (int b = 0; b < bars; b++)
        {
            float bt = b * bar;
            int root = bassRoots[b];
            int[] ch = chords[b % chords.Length];

            // Soft triangle root-fifth bass
            AddNoteToBuffer(buf, rate, NoteHz(root), bt, beat * 1.9f, 1, 0.16f, 1.8f);
            AddNoteToBuffer(buf, rate, NoteHz(root + 7), bt + beat * 2f, beat * 1.9f, 1, 0.13f, 2.0f);

            // Gentle 25% pulse arpeggio pad
            for (int s = 0; s < 8; s++)
            {
                int midi = ch[s % ch.Length] + (s >= 4 ? 12 : 0);
                AddNoteToBuffer(buf, rate, NoteHz(midi), bt + s * beat * 0.5f, beat * 0.48f, 3, 0.055f, 3.8f);
            }

            // Warm bell lead melody
            int[] barNotes = b < 8 ? melodyA[b] : melodyB[b - 8];
            for (int step = 0; step < 4; step++)
            {
                int m = barNotes[step];
                if (m <= 0) continue;
                float dur = (step < 3 && barNotes[step + 1] == 0) ? beat * 1.85f : beat * 0.92f;
                AddBellNote(buf, rate, NoteHz(m), bt + step * beat, dur, 0.17f);
            }
        }

        // Normalize gently
        for (int i = 0; i < buf.Length; i++)
            buf[i] = Math.Clamp(buf[i] * 0.85f, -0.95f, 0.95f);

        return new AudioStreamWav
        {
            Format = AudioStreamWav.FormatEnum.Format16Bits,
            MixRate = rate,
            Stereo = false,
            LoopMode = AudioStreamWav.LoopModeEnum.Forward,
            LoopBegin = 0,
            LoopEnd = totalSamples,
            Data = ToPcm16(buf),
        };
    }

    // «Битва за Базу» — driving D minor heroic chiptune battle loop (~144 BPM, 16 bars)
    private static AudioStreamWav BuildBattleMusic()
    {
        const int rate = 22050;
        const float bpm = 144f;
        const float beat = 60f / bpm;
        const float bar = beat * 4f;
        const int bars = 16;
        float totalDur = bar * bars;
        int totalSamples = (int)(totalDur * rate);
        var buf = new float[totalSamples];

        // Dm, Bb, C, A (heroic action loop)
        int[] roots = { 38, 34, 36, 33 };
        int[][] chords =
        {
            new[] { 50, 53, 57 }, // Dm
            new[] { 46, 50, 53 }, // Bb
            new[] { 48, 52, 55 }, // C
            new[] { 45, 49, 52 }, // A
        };

        // 8 steps per bar (eighth notes)
        int[][] leadA =
        {
            new[] { 62, 65, 69, 67, 65, 64, 62, 0 },
            new[] { 70, 69, 65, 62, 65, 69, 70, 0 },
            new[] { 72, 74, 72, 67, 64, 67, 72, 0 },
            new[] { 69, 0, 64, 67, 69, 73, 76, 0 },
            new[] { 74, 77, 74, 69, 65, 69, 74, 0 },
            new[] { 70, 74, 77, 74, 70, 69, 65, 0 },
            new[] { 72, 76, 79, 76, 72, 70, 67, 0 },
            new[] { 69, 73, 76, 73, 69, 67, 64, 0 },
        };
        int[][] leadB =
        {
            new[] { 74, 0, 77, 76, 74, 72, 74, 77 },
            new[] { 82, 0, 81, 77, 74, 77, 81, 0 },
            new[] { 79, 0, 76, 72, 76, 79, 84, 0 },
            new[] { 81, 79, 77, 76, 73, 76, 81, 0 },
            new[] { 86, 81, 77, 74, 77, 81, 86, 0 },
            new[] { 82, 77, 74, 70, 74, 77, 82, 0 },
            new[] { 84, 79, 76, 72, 76, 79, 84, 79 },
            new[] { 81, 76, 73, 69, 73, 76, 81, 0 },
        };

        for (int b = 0; b < bars; b++)
        {
            float bt = b * bar;
            int root = roots[b % roots.Length];
            int[] ch = chords[b % chords.Length];

            // Octave-pumping bassline on 8th notes
            for (int s = 0; s < 8; s++)
            {
                int midi = (s % 2 == 0) ? root : root + 12;
                AddNoteToBuffer(buf, rate, NoteHz(midi), bt + s * beat * 0.5f, beat * 0.44f, 1, 0.21f, 3.8f);
            }

            // Fast 16th-note chiptune arpeggio bed
            for (int s = 0; s < 16; s++)
            {
                int midi = ch[s % ch.Length] + 12;
                AddNoteToBuffer(buf, rate, NoteHz(midi), bt + s * beat * 0.25f, beat * 0.2f, 3, 0.048f, 6.0f);
            }

            // Crisp 25%-duty pulse lead
            int[] barNotes = b < 8 ? leadA[b] : leadB[b - 8];
            for (int s = 0; s < 8; s++)
            {
                int m = barNotes[s];
                if (m <= 0) continue;
                float dur = (s < 7 && barNotes[s + 1] == 0) ? beat * 0.9f : beat * 0.45f;
                AddNoteToBuffer(buf, rate, NoteHz(m), bt + s * beat * 0.5f, dur, 3, 0.14f, 3.2f);
            }

            // Chiptune drums: kick on 1 & 3, snare on 2 & 4, hi-hat on 8ths
            AddKick(buf, rate, bt, 0.30f);
            AddKick(buf, rate, bt + beat * 2f, 0.28f);
            if (b % 4 == 3) AddKick(buf, rate, bt + beat * 3.5f, 0.22f);
            AddNoiseHit(buf, rate, bt + beat, 0.085f, 0.14f, b * 17 + 1, 16f);
            AddNoiseHit(buf, rate, bt + beat * 3f, 0.085f, 0.14f, b * 17 + 2, 16f);
            for (int s = 0; s < 8; s++)
            {
                if (s % 2 == 1)
                    AddNoiseHit(buf, rate, bt + s * beat * 0.5f, 0.032f, 0.055f, b * 31 + s, 28f);
            }
        }

        for (int i = 0; i < buf.Length; i++)
            buf[i] = Math.Clamp(buf[i] * 0.80f, -0.95f, 0.95f);

        return new AudioStreamWav
        {
            Format = AudioStreamWav.FormatEnum.Format16Bits,
            MixRate = rate,
            Stereo = false,
            LoopMode = AudioStreamWav.LoopModeEnum.Forward,
            LoopBegin = 0,
            LoopEnd = totalSamples,
            Data = ToPcm16(buf),
        };
    }

    private AudioStreamWav GetTone(string key, float f0, float f1, float dur, int wave = 0, float vol = 0.25f)
    {
        if (_cache.TryGetValue(key, out var cached)) return cached;
        const int rate = 22050;
        int samples = Math.Max(64, (int)(rate * dur));
        var buf = new float[samples];
        double phase = 0.0;
        for (int i = 0; i < samples; i++)
        {
            float t = (float)i / samples;
            float freq = f0 + (f1 - f0) * t;
            phase += freq / rate;
            float frac = (float)(phase - Math.Floor(phase));
            float env = 1f - t;
            buf[i] = SampleWave(frac, wave) * env * vol;
        }
        var wav = new AudioStreamWav
        {
            Format = AudioStreamWav.FormatEnum.Format16Bits,
            MixRate = rate,
            Stereo = false,
            Data = ToPcm16(buf),
        };
        _cache[key] = wav;
        return wav;
    }

    private AudioStreamWav GetSequence(string key, (float Freq, float Start, float Dur, int Wave, float Vol)[] notes, float totalDur)
    {
        if (_cache.TryGetValue(key, out var cached)) return cached;
        const int rate = 22050;
        int samples = Math.Max(128, (int)(rate * totalDur));
        var buf = new float[samples];
        foreach (var (freq, start, dur, wave, vol) in notes)
            AddNoteToBuffer(buf, rate, freq, start, dur, wave, vol, 3.0f);
        var wav = new AudioStreamWav
        {
            Format = AudioStreamWav.FormatEnum.Format16Bits,
            MixRate = rate,
            Stereo = false,
            Data = ToPcm16(buf),
        };
        _cache[key] = wav;
        return wav;
    }

    private void PlayStream(AudioStreamWav stream)
    {
        if (Muted || _players.Count == 0) return;
        var p = _players[_nextIdx++ % _players.Count];
        p.Stream = stream;
        p.Play();
    }

    private void Play(string key, float f0, float f1, float dur, int wave = 0, float vol = 0.22f)
    {
        if (Muted || _players.Count == 0) return;
        PlayStream(GetTone(key, f0, f1, dur, wave, vol));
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

    // ===== CASE OPENING SFX =====
    public void CaseLatch()
    {
        if (Muted) return;
        const int rate = 22050;
        const string key = "case_latch";
        if (!_cache.TryGetValue(key, out var wav))
        {
            const float dur = 0.22f;
            int samples = (int)(rate * dur);
            var buf = new float[samples];
            // Woody/metallic clunk sweeping up
            double phase = 0;
            for (int i = 0; i < (int)(rate * 0.12f); i++)
            {
                float t = i / (rate * 0.12f);
                phase += (160f + 150f * t) / rate;
                float frac = (float)(phase - Math.Floor(phase));
                buf[i] += SampleWave(frac, 1) * (1f - t) * 0.28f;
            }
            // Crisp metallic latch click
            AddNoteToBuffer(buf, rate, 920f, 0.09f, 0.045f, 0, 0.18f, 9f);
            AddNoteToBuffer(buf, rate, 1280f, 0.12f, 0.06f, 3, 0.16f, 8f);
            AddNoiseHit(buf, rate, 0.01f, 0.04f, 0.12f, 77, 22f);
            wav = new AudioStreamWav
            {
                Format = AudioStreamWav.FormatEnum.Format16Bits,
                MixRate = rate,
                Stereo = false,
                Data = ToPcm16(buf),
            };
            _cache[key] = wav;
        }
        PlayStream(wav);
    }

    public void CaseTick(int step)
    {
        int idx = Math.Abs(step) % 12;
        float freq = 480f + idx * 42f;
        Play($"case_tick_{idx}", freq, freq * 0.86f, 0.035f, 1, 0.16f);
    }

    public void CaseReveal(int tier)
    {
        if (Muted) return;
        int t = Math.Clamp(tier, 0, 5);
        AudioStreamWav wav = t switch
        {
            0 => GetSequence("case_rev_0", new[]
            {
                (523.25f, 0.00f, 0.16f, 1, 0.22f),
                (783.99f, 0.09f, 0.24f, 1, 0.24f),
            }, 0.36f),
            1 => GetSequence("case_rev_1", new[]
            {
                (523.25f, 0.00f, 0.14f, 1, 0.22f),
                (659.25f, 0.07f, 0.16f, 1, 0.22f),
                (783.99f, 0.14f, 0.28f, 3, 0.20f),
            }, 0.44f),
            2 => GetSequence("case_rev_2", new[]
            {
                (587.33f, 0.00f, 0.14f, 3, 0.20f),
                (739.99f, 0.06f, 0.16f, 3, 0.20f),
                (880.00f, 0.12f, 0.18f, 3, 0.22f),
                (1174.66f, 0.19f, 0.34f, 1, 0.26f),
            }, 0.56f),
            3 => GetSequence("case_rev_3", new[]
            {
                (659.25f, 0.00f, 0.14f, 3, 0.20f),
                (830.61f, 0.06f, 0.15f, 3, 0.20f),
                (987.77f, 0.12f, 0.16f, 3, 0.20f),
                (1318.51f, 0.18f, 0.22f, 1, 0.24f),
                (1661.22f, 0.25f, 0.38f, 2, 0.26f),
            }, 0.66f),
            4 => GetSequence("case_rev_4", new[]
            {
                (261.63f, 0.00f, 0.58f, 1, 0.22f),
                (523.25f, 0.00f, 0.16f, 3, 0.18f),
                (659.25f, 0.06f, 0.16f, 3, 0.18f),
                (783.99f, 0.12f, 0.18f, 3, 0.18f),
                (987.77f, 0.18f, 0.20f, 3, 0.20f),
                (1046.50f, 0.24f, 0.36f, 1, 0.24f),
                (1318.51f, 0.30f, 0.44f, 2, 0.24f),
            }, 0.78f),
            _ => GetSequence("case_rev_5", new[]
            {
                (146.83f, 0.00f, 0.72f, 0, 0.20f),
                (293.66f, 0.00f, 0.68f, 1, 0.20f),
                (587.33f, 0.00f, 0.18f, 3, 0.18f),
                (698.46f, 0.06f, 0.18f, 3, 0.18f),
                (880.00f, 0.12f, 0.20f, 3, 0.18f),
                (1046.50f, 0.18f, 0.22f, 3, 0.18f),
                (1174.66f, 0.24f, 0.32f, 1, 0.22f),
                (1396.91f, 0.30f, 0.38f, 2, 0.22f),
                (1760.00f, 0.36f, 0.56f, 2, 0.24f),
                (1174.66f, 0.42f, 0.50f, 3, 0.14f),
            }, 0.96f),
        };
        PlayStream(wav);
    }
}
