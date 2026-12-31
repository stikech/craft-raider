using System;
using System.Collections.Generic;
using System.Linq;
using CraftBase.Core;
using CraftBase.Data;
using CraftBase.Game;
using Godot;

namespace CraftBase.UI;

public sealed partial class MainController : Control
{
    private GameStore _store = null!;
    private RetroAudio _audio = null!;
    private UpdateChecker _updater = null!;

    private PanelContainer _updateBanner = null!;
    private string _updateUrl = "";

    private Label _hudKeep = null!, _hudEm = null!, _hudOre = null!, _hudTickets = null!;
    private Button _btnDevTop = null!, _btnMute = null!;
    private Label _toastLbl = null!;
    private float _toastTimer;

    private string _activeTab = "base";
    private Control _tabBase = null!, _tabHero = null!, _tabCases = null!, _tabGames = null!;
    private Button _navBase = null!, _navHero = null!, _navCases = null!, _navGames = null!;

    // Base tab refs
    private BaseIslandView _island = null!;
    private Label _baseRate = null!, _stageTitle = null!, _stageSub = null!, _questTitle = null!, _questReward = null!;
    private Button _btnPlay = null!, _btnResetStage = null!, _btnCollect = null!, _btnClaimQuest = null!;
    private ProgressBar _stageBar = null!, _questBar = null!;
    private VBoxContainer _buildingsBox = null!;

    // Hero tab refs
    private TextureRect _heroPreview = null!;
    private Label _heroStatsLbl = null!;
    private HBoxContainer _equipRow = null!;
    private GridContainer _invGrid = null!;
    private VBoxContainer _petsBox = null!, _heroUpBox = null!;

    // Cases tab refs
    private VBoxContainer _casesBox = null!;

    // Games tab refs
    private VBoxContainer _gamesBox = null!;

    // Battle overlay refs
    private Control _battleOverlay = null!;
    private BattleArena _battle = null!;
    private Label _bTimer = null!, _bLoot = null!, _bCombo = null!, _bMilestone = null!, _bBanner = null!, _bBossName = null!, _bHpTxt = null!, _bLvlTxt = null!;
    private ProgressBar _bXpBar = null!, _bFuryBar = null!, _bBossBar = null!, _bHpBar = null!;
    private Button _bDevBtn = null!, _bSpeedBtn = null!, _bDashBtn = null!;
    private HBoxContainer _bSkills = null!;
    private ColorRect _lowHpTint = null!, _furyTint = null!;

    // Modal overlay
    private Control _modalRoot = null!;
    private VBoxContainer _modalBody = null!;
    private Label _modalTitle = null!;
    private MiniGameArena? _mgArena;

    private double _passiveAcc;
    private int _verTaps;
    private int _caseAnimSeq;
    private readonly Random _rng = new();

    public override void _Ready()
    {
        _store = new GameStore();
        _audio = new RetroAudio { Muted = _store.State.Muted };
        _updater = new UpdateChecker();
        AddChild(_audio);
        AddChild(_updater);

        _updater.UpdateAvailable += (url, ver) =>
        {
            _updateUrl = url;
            _updateBanner.Visible = true;
            ShowToast($"Доступно обновление: {ver}");
        };

        BuildShell();
        _store.Changed += RefreshAll;
        RefreshAll();

        if (_store.OfflineReport != null)
        {
            var r = _store.OfflineReport;
            _store.OfflineReport = null;
            OpenOfflineModal(r);
        }
    }

    public override void _Process(double delta)
    {
        _passiveAcc += delta;
        if (_passiveAcc >= 0.5)
        {
            _store.TickPassive(_passiveAcc);
            _passiveAcc = 0;
            UpdateHarvestButton();
        }
        if (_toastTimer > 0)
        {
            _toastTimer -= (float)delta;
            if (_toastTimer <= 0) _toastLbl.Visible = false;
        }
    }

    private void ShowToast(string msg)
    {
        _toastLbl.Text = msg;
        _toastLbl.Visible = true;
        _toastTimer = 2.4f;
    }

    private void BuildShell()
    {
        var bg = new ColorRect { Color = Color.FromHtml("#E7F7FF") };
        bg.SetAnchorsPreset(LayoutPreset.FullRect);
        AddChild(bg);

        var root = new VBoxContainer();
        root.SetAnchorsPreset(LayoutPreset.FullRect);
        root.AddThemeConstantOverride("separation", 0);
        AddChild(root);

        // Update banner (hidden until GitHub release changes)
        _updateBanner = new PanelContainer { Visible = false };
        _updateBanner.AddThemeStyleboxOverride("panel", PixelTheme.Box(Color.FromHtml("#FF7B00"), PixelTheme.WoodOut, 2, 0, 8, 4));
        var ubRow = new HBoxContainer();
        var ubLbl = PixelTheme.MakeLabel("Доступно обновление игры!", 12, Colors.White);
        ubLbl.SizeFlagsHorizontal = SizeFlags.ExpandFill;
        var ubBtn = PixelTheme.MakeBtn("Скачать APK", PixelTheme.Emerald, Colors.White, 12, 30);
        ubBtn.Pressed += () => { if (!string.IsNullOrEmpty(_updateUrl)) OS.ShellOpen(_updateUrl); };
        ubRow.AddChild(ubLbl); ubRow.AddChild(ubBtn);
        _updateBanner.AddChild(ubRow);
        root.AddChild(_updateBanner);

        // Top HUD
        var topHud = new PanelContainer();
        topHud.AddThemeStyleboxOverride("panel", PixelTheme.Box(PixelTheme.OakDark, PixelTheme.WoodOut, 2, 0, 8, 6));
        var topRow = new HBoxContainer();
        topRow.AddThemeConstantOverride("separation", 6);
        _hudKeep = PixelTheme.MakeLabel("База 1", 12, Colors.White);
        _hudEm = PixelTheme.MakeLabel("60", 12, Color.FromHtml("#7CFF9B"));
        _hudOre = PixelTheme.MakeLabel("12", 12, Color.FromHtml("#82F2FF"));
        _hudTickets = PixelTheme.MakeLabel("3", 12, Color.FromHtml("#FFE169"));
        var spacer = new Control { SizeFlagsHorizontal = SizeFlags.ExpandFill };
        _btnDevTop = PixelTheme.MakeBtn("🛠", PixelTheme.Oak, Colors.White, 14, 32);
        _btnDevTop.CustomMinimumSize = new Vector2(36, 32);
        _btnDevTop.Pressed += OpenDevModal;
        _btnMute = PixelTheme.MakeBtn(_store.State.Muted ? "🔇" : "🔊", PixelTheme.Oak, Colors.White, 14, 32);
        _btnMute.CustomMinimumSize = new Vector2(36, 32);
        _btnMute.Pressed += () => { _audio.Muted = _store.ToggleMute(); _btnMute.Text = _audio.Muted ? "🔇" : "🔊"; };

        topRow.AddChild(PixelTheme.MakeIcon("keep", 20)); topRow.AddChild(_hudKeep);
        topRow.AddChild(PixelTheme.MakeIcon("emerald", 18)); topRow.AddChild(_hudEm);
        topRow.AddChild(PixelTheme.MakeIcon("ore", 18)); topRow.AddChild(_hudOre);
        topRow.AddChild(PixelTheme.MakeIcon("ticket", 18)); topRow.AddChild(_hudTickets);
        topRow.AddChild(spacer);
        topRow.AddChild(_btnDevTop); topRow.AddChild(_btnMute);
        topHud.AddChild(topRow);
        root.AddChild(topHud);

        // Scrollable tabs area
        var scroll = new ScrollContainer { SizeFlagsVertical = SizeFlags.ExpandFill, HorizontalScrollMode = ScrollContainer.ScrollMode.Disabled };
        root.AddChild(scroll);
        var tabHost = new VBoxContainer { SizeFlagsHorizontal = SizeFlags.ExpandFill };
        tabHost.AddThemeConstantOverride("separation", 8);
        scroll.AddChild(tabHost);

        _tabBase = BuildBaseTab(); tabHost.AddChild(_tabBase);
        _tabHero = BuildHeroTab(); tabHost.AddChild(_tabHero);
        _tabCases = BuildCasesTab(); tabHost.AddChild(_tabCases);
        _tabGames = BuildGamesTab(); tabHost.AddChild(_tabGames);

        // Bottom Nav
        var navPanel = new PanelContainer();
        navPanel.AddThemeStyleboxOverride("panel", PixelTheme.Box(PixelTheme.OakDark, PixelTheme.WoodOut, 2, 0, 6, 6));
        var navRow = new HBoxContainer();
        navRow.AddThemeConstantOverride("separation", 6);
        _navBase = MakeNavBtn("База", "base");
        _navHero = MakeNavBtn("Герой", "hero");
        _navCases = MakeNavBtn("Кейсы", "cases");
        _navGames = MakeNavBtn("Игры", "games");
        navRow.AddChild(_navBase); navRow.AddChild(_navHero); navRow.AddChild(_navCases); navRow.AddChild(_navGames);
        navPanel.AddChild(navRow);
        root.AddChild(navPanel);

        BuildBattleOverlay();
        BuildModalRoot();

        // Toast label
        _toastLbl = PixelTheme.MakeLabel("", 13, Colors.White, HorizontalAlignment.Center);
        _toastLbl.Visible = false;
        _toastLbl.AddThemeStyleboxOverride("normal", PixelTheme.Box(new Color(0.15f, 0.1f, 0.06f, 0.94f), PixelTheme.Gold, 2, 6, 10, 6));
        _toastLbl.SetAnchorsPreset(LayoutPreset.TopWide);
        _toastLbl.OffsetTop = 58; _toastLbl.OffsetLeft = 20; _toastLbl.OffsetRight = -20;
        AddChild(_toastLbl);

        SwitchTab("base");
    }

    private Button MakeNavBtn(string label, string id)
    {
        var b = PixelTheme.MakeBtn(label, Color.FromHtml("#5E3C20"), Color.FromHtml("#EED9B7"), 12, 44);
        b.SizeFlagsHorizontal = SizeFlags.ExpandFill;
        b.Pressed += () => { _audio.Click(); SwitchTab(id); };
        return b;
    }

    private void SwitchTab(string id)
    {
        _activeTab = id;
        _tabBase.Visible = id == "base";
        _tabHero.Visible = id == "hero";
        _tabCases.Visible = id == "cases";
        _tabGames.Visible = id == "games";
        SetNavActive(_navBase, id == "base");
        SetNavActive(_navHero, id == "hero");
        SetNavActive(_navCases, id == "cases");
        SetNavActive(_navGames, id == "games");
        RefreshAll();
    }

    private static void SetNavActive(Button b, bool active)
    {
        b.AddThemeStyleboxOverride("normal", PixelTheme.Box(active ? Color.FromHtml("#4CC93E") : Color.FromHtml("#5E3C20"), PixelTheme.WoodOut, 2, 7, 4, 6));
        b.AddThemeColorOverride("font_color", active ? Colors.White : Color.FromHtml("#EED9B7"));
    }

    private Control BuildBaseTab()
    {
        var v = new VBoxContainer();
        v.AddThemeConstantOverride("separation", 8);

        _island = new BaseIslandView();
        _island.Setup(_store, _audio);
        _island.Collected += (em, ore) => ShowToast($"Собрано: +{em}💎 +{ore}⛏");
        v.AddChild(_island);

        var pad = new VBoxContainer();
        pad.AddThemeConstantOverride("separation", 8);
        var margin = new MarginContainer();
        margin.AddThemeConstantOverride("margin_left", 8); margin.AddThemeConstantOverride("margin_right", 8); margin.AddThemeConstantOverride("margin_bottom", 10);
        margin.AddChild(pad); v.AddChild(margin);

        var rateRow = new HBoxContainer();
        _baseRate = PixelTheme.MakeLabel("+0.2💎/с", 12, Color.FromHtml("#167A34"));
        _baseRate.SizeFlagsHorizontal = SizeFlags.ExpandFill;
        _btnCollect = PixelTheme.MakeBtn("Собрать", PixelTheme.Gold, PixelTheme.WoodOut, 12, 32);
        _btnCollect.Pressed += () => { var (em, ore) = _store.CollectStored(); if (em > 0 || ore > 0) { _audio.Emerald(); ShowToast($"Собрано: +{em}💎 +{ore}⛏"); } };
        rateRow.AddChild(_baseRate); rateRow.AddChild(_btnCollect);
        pad.AddChild(rateRow);

        // Stage launch card
        var sCard = PixelTheme.MakeCard(PixelTheme.Oak);
        var sV = new VBoxContainer(); sV.AddThemeConstantOverride("separation", 5);
        var sHead = new HBoxContainer();
        var sHeadLbl = PixelTheme.MakeLabel("Зона (6 мин • 2 МБ + босс)", 11, Colors.White);
        sHeadLbl.SizeFlagsHorizontal = SizeFlags.ExpandFill;
        var btnMaps = PixelTheme.MakeBtn("Карты", PixelTheme.Cream, PixelTheme.WoodOut, 11, 28);
        btnMaps.Pressed += OpenStagesModal;
        sHead.AddChild(sHeadLbl); sHead.AddChild(btnMaps);
        sV.AddChild(sHead);

        var sMid = new HBoxContainer(); sMid.AddThemeConstantOverride("separation", 8);
        var sInfo = new VBoxContainer { SizeFlagsHorizontal = SizeFlags.ExpandFill };
        _stageTitle = PixelTheme.MakeLabel("Солнечный Луг", 14, Colors.White);
        _stageSub = PixelTheme.MakeLabel("00:00 / 06:00", 11, Color.FromHtml("#FFF5DE"));
        sInfo.AddChild(_stageTitle); sInfo.AddChild(_stageSub);
        _btnPlay = PixelTheme.MakeBtn("В БОЙ!", PixelTheme.Emerald, Colors.White, 14, 44);
        _btnPlay.CustomMinimumSize = new Vector2(106, 44);
        _btnPlay.Pressed += () => { _audio.Click(); LaunchBattle(_store.GetSelectedStage()); };
        sMid.AddChild(sInfo); sMid.AddChild(_btnPlay);
        sV.AddChild(sMid);

        _stageBar = new ProgressBar { MaxValue = 100, ShowPercentage = false, CustomMinimumSize = new Vector2(0, 12) };
        sV.AddChild(_stageBar);
        _btnResetStage = PixelTheme.MakeBtn("↺ Начать карту сначала", PixelTheme.OakDark, Color.FromHtml("#FFE169"), 10, 26);
        _btnResetStage.Pressed += () => { _store.ResetStageProgress(_store.GetSelectedStage().Id); ShowToast("Точка сохранения сброшена"); };
        sV.AddChild(_btnResetStage);
        sCard.AddChild(sV); pad.AddChild(sCard);

        // Quest bar
        var qCard = PixelTheme.MakeCard(Color.FromHtml("#FFF4CC"));
        var qRow = new HBoxContainer(); qRow.AddThemeConstantOverride("separation", 8);
        var qV = new VBoxContainer { SizeFlagsHorizontal = SizeFlags.ExpandFill };
        _questTitle = PixelTheme.MakeLabel("Убить мобов: 25", 12);
        _questBar = new ProgressBar { MaxValue = 100, ShowPercentage = false, CustomMinimumSize = new Vector2(0, 8) };
        _questReward = PixelTheme.MakeLabel("", 10, Color.FromHtml("#6C5239"));
        qV.AddChild(_questTitle); qV.AddChild(_questBar); qV.AddChild(_questReward);
        _btnClaimQuest = PixelTheme.MakeBtn("В процессе", PixelTheme.Gold, PixelTheme.WoodOut, 11, 36);
        _btnClaimQuest.Pressed += () => { var q = _store.ClaimCurrentQuest(); if (q != null) { _audio.QuestClaim(); ShowToast($"Награда: +{q.RewardEm}💎 +{q.RewardOre}⛏"); } };
        qRow.AddChild(qV); qRow.AddChild(_btnClaimQuest);
        qCard.AddChild(qRow); pad.AddChild(qCard);

        pad.AddChild(PixelTheme.MakeLabel("Постройки базы", 15));
        _buildingsBox = new VBoxContainer(); _buildingsBox.AddThemeConstantOverride("separation", 6);
        pad.AddChild(_buildingsBox);
        return v;
    }

    private Control BuildHeroTab()
    {
        var m = new MarginContainer();
        m.AddThemeConstantOverride("margin_left", 8); m.AddThemeConstantOverride("margin_right", 8); m.AddThemeConstantOverride("margin_top", 8); m.AddThemeConstantOverride("margin_bottom", 12);
        var v = new VBoxContainer(); v.AddThemeConstantOverride("separation", 8); m.AddChild(v);

        var card = PixelTheme.MakeCard(Color.FromHtml("#4FC3F7"));
        var row = new HBoxContainer(); row.AddThemeConstantOverride("separation", 10);
        _heroPreview = new TextureRect { CustomMinimumSize = new Vector2(76, 76), ExpandMode = TextureRect.ExpandModeEnum.IgnoreSize, StretchMode = TextureRect.StretchModeEnum.KeepAspectCentered, TextureFilter = CanvasItem.TextureFilterEnum.Nearest };
        _heroStatsLbl = PixelTheme.MakeLabel("", 13, Colors.White);
        _heroStatsLbl.SizeFlagsHorizontal = SizeFlags.ExpandFill;
        row.AddChild(_heroPreview); row.AddChild(_heroStatsLbl);
        card.AddChild(row); v.AddChild(card);

        var eqHead = new HBoxContainer();
        var eqLbl = PixelTheme.MakeLabel("Экипировка", 15); eqLbl.SizeFlagsHorizontal = SizeFlags.ExpandFill;
        var mergeBtn = PixelTheme.MakeBtn("Слить всё", PixelTheme.Diamond, PixelTheme.WoodOut, 12, 34);
        mergeBtn.Pressed += () => { int c = _store.MergeAll(); _audio.Chest(); ShowToast(c > 0 ? $"Слито улучшений: {c}!" : "Нужно 3 одинаковых предмета"); };
        eqHead.AddChild(eqLbl); eqHead.AddChild(mergeBtn); v.AddChild(eqHead);

        _equipRow = new HBoxContainer(); _equipRow.AddThemeConstantOverride("separation", 6); v.AddChild(_equipRow);
        v.AddChild(PixelTheme.MakeLabel("Инвентарь (нажми чтобы надеть)", 14));
        _invGrid = new GridContainer { Columns = 4 };
        _invGrid.AddThemeConstantOverride("h_separation", 6); _invGrid.AddThemeConstantOverride("v_separation", 6);
        v.AddChild(_invGrid);

        v.AddChild(PixelTheme.MakeLabel("Питомцы (помогают в бою)", 15));
        _petsBox = new VBoxContainer(); _petsBox.AddThemeConstantOverride("separation", 6); v.AddChild(_petsBox);

        v.AddChild(PixelTheme.MakeLabel("Прокачка героя", 15));
        _heroUpBox = new VBoxContainer(); _heroUpBox.AddThemeConstantOverride("separation", 6); v.AddChild(_heroUpBox);

        var foot = new HBoxContainer();
        var resetBtn = PixelTheme.MakeBtn("Сбросить прогресс", PixelTheme.Danger, Colors.White, 11, 32);
        resetBtn.Pressed += () => { _store.Reset(); ShowToast("Прогресс сброшен"); };
        var verBtn = PixelTheme.MakeBtn($"v: {BuildInfo.Version}", PixelTheme.Cream, PixelTheme.WoodOut, 11, 32);
        verBtn.Pressed += () => { _verTaps++; if (_verTaps >= 5) { _verTaps = 0; _store.SetDevButtonHidden(false); ShowToast("Кнопка 🛠 возвращена!"); } };
        foot.AddChild(resetBtn);
        foot.AddChild(new Control { SizeFlagsHorizontal = SizeFlags.ExpandFill });
        foot.AddChild(verBtn);
        v.AddChild(foot);
        return m;
    }

    private Control BuildCasesTab()
    {
        var m = new MarginContainer();
        m.AddThemeConstantOverride("margin_left", 8); m.AddThemeConstantOverride("margin_right", 8); m.AddThemeConstantOverride("margin_top", 8); m.AddThemeConstantOverride("margin_bottom", 12);
        var v = new VBoxContainer(); v.AddThemeConstantOverride("separation", 8); m.AddChild(v);
        var banner = PixelTheme.MakeCard(Color.FromHtml("#6D28D9"));
        banner.AddChild(PixelTheme.MakeLabel("Кейсы со снаряжением\nРедкости: Обычный → Необычный → Редкий → Эпический → Легендарный → Мифический", 12, Colors.White));
        v.AddChild(banner);
        _casesBox = new VBoxContainer(); _casesBox.AddThemeConstantOverride("separation", 8); v.AddChild(_casesBox);
        return m;
    }

    private Control BuildGamesTab()
    {
        var m = new MarginContainer();
        m.AddThemeConstantOverride("margin_left", 8); m.AddThemeConstantOverride("margin_right", 8); m.AddThemeConstantOverride("margin_top", 8); m.AddThemeConstantOverride("margin_bottom", 12);
        var v = new VBoxContainer(); v.AddThemeConstantOverride("separation", 8); m.AddChild(v);
        v.AddChild(PixelTheme.MakeLabel("Мини-игры (руда, изумруды и кейсы)", 15));
        _gamesBox = new VBoxContainer(); _gamesBox.AddThemeConstantOverride("separation", 8); v.AddChild(_gamesBox);
        return m;
    }

    private void BuildBattleOverlay()
    {
        _battleOverlay = new Control { Visible = false };
        _battleOverlay.SetAnchorsPreset(LayoutPreset.FullRect);
        AddChild(_battleOverlay);

        _battle = new BattleArena();
        _battle.SetAnchorsPreset(LayoutPreset.FullRect);
        _battle.HudUpdated += UpdateBattleHud;
        _battle.BannerChanged += txt => { _bBanner.Text = txt; _bBanner.Visible = !string.IsNullOrEmpty(txt); };
        _battle.SkillsChanged += RenderBattleSkills;
        _battle.LevelUpTriggered += OpenLevelUpModal;
        _battle.Finished += OpenSummaryModal;
        _battleOverlay.AddChild(_battle);

        _furyTint = new ColorRect { Color = new Color(1f, 0.78f, 0f, 0.14f), Visible = false, MouseFilter = MouseFilterEnum.Ignore };
        _furyTint.SetAnchorsPreset(LayoutPreset.FullRect); _battleOverlay.AddChild(_furyTint);
        _lowHpTint = new ColorRect { Color = new Color(1f, 0.15f, 0.15f, 0.18f), Visible = false, MouseFilter = MouseFilterEnum.Ignore };
        _lowHpTint.SetAnchorsPreset(LayoutPreset.FullRect); _battleOverlay.AddChild(_lowHpTint);

        var top = new VBoxContainer { MouseFilter = MouseFilterEnum.Ignore };
        top.SetAnchorsPreset(LayoutPreset.TopWide);
        top.OffsetLeft = 8; top.OffsetRight = -8; top.OffsetTop = 8;
        top.AddThemeConstantOverride("separation", 4);
        _battleOverlay.AddChild(top);

        var r1 = new HBoxContainer(); r1.AddThemeConstantOverride("separation", 6);
        _bTimer = PixelTheme.MakeLabel("06:00", 14, Colors.White);
        _bLoot = PixelTheme.MakeLabel("0💎 0⛏ 0🎁", 12, Colors.White); _bLoot.SizeFlagsHorizontal = SizeFlags.ExpandFill;
        _bDevBtn = PixelTheme.MakeBtn("🛠", PixelTheme.Cream, PixelTheme.WoodOut, 13, 32); _bDevBtn.Pressed += OpenDevModal;
        _bSpeedBtn = PixelTheme.MakeBtn("1x", PixelTheme.Cream, PixelTheme.WoodOut, 12, 32);
        _bSpeedBtn.Pressed += () => { int sp = _battle.ToggleSpeed(); _bSpeedBtn.Text = $"{sp}x"; };
        var pauseBtn = PixelTheme.MakeBtn("II", PixelTheme.Cream, PixelTheme.WoodOut, 12, 32);
        pauseBtn.Pressed += () => { _battle.SetPaused(true); OpenPauseModal(); };
        r1.AddChild(_bTimer); r1.AddChild(_bLoot); r1.AddChild(_bDevBtn); r1.AddChild(_bSpeedBtn); r1.AddChild(pauseBtn);
        top.AddChild(r1);

        _bXpBar = new ProgressBar { MaxValue = 100, ShowPercentage = false, CustomMinimumSize = new Vector2(0, 14) };
        _bLvlTxt = PixelTheme.MakeLabel("Ур. 1", 10, Colors.White, HorizontalAlignment.Center);
        _bXpBar.AddChild(_bLvlTxt); _bLvlTxt.SetAnchorsPreset(LayoutPreset.FullRect);
        top.AddChild(_bXpBar);

        var r2 = new HBoxContainer(); r2.AddThemeConstantOverride("separation", 6);
        _bCombo = PixelTheme.MakeLabel("×2", 12, Color.FromHtml("#FFE14D")); _bCombo.Visible = false;
        _bFuryBar = new ProgressBar { MaxValue = 100, ShowPercentage = false, CustomMinimumSize = new Vector2(0, 14), SizeFlagsHorizontal = SizeFlags.ExpandFill };
        _bMilestone = PixelTheme.MakeLabel("МБ1: 02:00", 11, Color.FromHtml("#FFE169"));
        r2.AddChild(_bCombo); r2.AddChild(_bFuryBar); r2.AddChild(_bMilestone);
        top.AddChild(r2);

        _bBossName = PixelTheme.MakeLabel("", 12, Color.FromHtml("#FFE159"), HorizontalAlignment.Center); _bBossName.Visible = false;
        _bBossBar = new ProgressBar { MaxValue = 100, ShowPercentage = false, CustomMinimumSize = new Vector2(0, 12) }; _bBossBar.Visible = false;
        top.AddChild(_bBossName); top.AddChild(_bBossBar);

        _bBanner = PixelTheme.MakeLabel("", 14, Colors.White, HorizontalAlignment.Center);
        _bBanner.Visible = false;
        _bBanner.AddThemeStyleboxOverride("normal", PixelTheme.Box(Color.FromHtml("#E53935"), PixelTheme.WoodOut, 2, 7, 10, 5));
        _bBanner.SetAnchorsPreset(LayoutPreset.TopWide);
        _bBanner.OffsetTop = 112; _bBanner.OffsetLeft = 24; _bBanner.OffsetRight = -24;
        _battleOverlay.AddChild(_bBanner);

        var bot = new VBoxContainer { MouseFilter = MouseFilterEnum.Ignore };
        bot.SetAnchorsPreset(LayoutPreset.BottomWide);
        bot.OffsetLeft = 8; bot.OffsetRight = -8; bot.OffsetBottom = -10;
        bot.OffsetTop = -110;
        _battleOverlay.AddChild(bot);

        var br = new HBoxContainer(); br.AddThemeConstantOverride("separation", 6);
        var skillScroll = new ScrollContainer { SizeFlagsHorizontal = SizeFlags.ExpandFill, VerticalScrollMode = ScrollContainer.ScrollMode.Disabled, CustomMinimumSize = new Vector2(0, 40) };
        _bSkills = new HBoxContainer(); _bSkills.AddThemeConstantOverride("separation", 4);
        skillScroll.AddChild(_bSkills);
        _bDashBtn = PixelTheme.MakeBtn("⚡\nРЫВОК", PixelTheme.Diamond, Colors.White, 12, 62);
        _bDashBtn.CustomMinimumSize = new Vector2(68, 62);
        _bDashBtn.Pressed += () => _battle.TriggerDash();
        br.AddChild(skillScroll); br.AddChild(_bDashBtn);
        bot.AddChild(br);

        _bHpBar = new ProgressBar { MaxValue = 100, ShowPercentage = false, CustomMinimumSize = new Vector2(0, 22) };
        _bHpTxt = PixelTheme.MakeLabel("120 / 120", 12, Colors.White, HorizontalAlignment.Center);
        _bHpBar.AddChild(_bHpTxt); _bHpTxt.SetAnchorsPreset(LayoutPreset.FullRect);
        bot.AddChild(_bHpBar);
    }

    private void BuildModalRoot()
    {
        _modalRoot = new Control { Visible = false };
        _modalRoot.SetAnchorsPreset(LayoutPreset.FullRect);
        var dim = new ColorRect { Color = new Color(0, 0, 0, 0.68f) };
        dim.SetAnchorsPreset(LayoutPreset.FullRect);
        _modalRoot.AddChild(dim);

        var margin = new MarginContainer();
        margin.SetAnchorsPreset(LayoutPreset.FullRect);
        margin.AddThemeConstantOverride("margin_left", 16);
        margin.AddThemeConstantOverride("margin_right", 16);
        margin.AddThemeConstantOverride("margin_top", 56);
        margin.AddThemeConstantOverride("margin_bottom", 56);
        _modalRoot.AddChild(margin);

        var center = new CenterContainer();
        margin.AddChild(center);

        var card = PixelTheme.MakeCard(PixelTheme.Cream, PixelTheme.WoodOut, 12);
        card.CustomMinimumSize = new Vector2(360, 0);
        var outer = new VBoxContainer(); outer.AddThemeConstantOverride("separation", 8);
        var head = new HBoxContainer();
        _modalTitle = PixelTheme.MakeLabel("", 17); _modalTitle.SizeFlagsHorizontal = SizeFlags.ExpandFill;
        var closeBtn = PixelTheme.MakeBtn("✕", PixelTheme.Danger, Colors.White, 14, 32);
        closeBtn.CustomMinimumSize = new Vector2(34, 32);
        closeBtn.Pressed += CloseModal;
        head.AddChild(_modalTitle); head.AddChild(closeBtn);
        outer.AddChild(head);

        var scroll = new ScrollContainer { CustomMinimumSize = new Vector2(336, 420), HorizontalScrollMode = ScrollContainer.ScrollMode.Disabled };
        _modalBody = new VBoxContainer { SizeFlagsHorizontal = SizeFlags.ExpandFill };
        _modalBody.AddThemeConstantOverride("separation", 6);
        scroll.AddChild(_modalBody);
        scroll.SizeFlagsVertical = SizeFlags.ExpandFill;
        outer.AddChild(scroll);
        card.AddChild(outer);
        center.AddChild(card);
        AddChild(_modalRoot);
    }

    private void OpenModal(string title)
    {
        _caseAnimSeq++;
        ClearChildren(_modalBody);
        _modalTitle.Text = title;
        _modalRoot.Visible = true;
    }

    private void CloseModal()
    {
        _caseAnimSeq++;
        if (_mgArena != null) { _mgArena.StopAndBank(); _mgArena = null; }
        _modalRoot.Visible = false;
        if (_battle.Running && _battle.Paused && _battleOverlay.Visible) _battle.SetPaused(false);
        RefreshAll();
    }

    private static void ClearChildren(Node parent)
    {
        foreach (Node c in parent.GetChildren()) { parent.RemoveChild(c); c.QueueFree(); }
    }

    private void UpdateHarvestButton()
    {
        long em = (long)Math.Floor(_store.State.StoredEmeralds);
        long ore = (long)Math.Floor(_store.State.StoredOre);
        _btnCollect.Visible = em >= 1 || ore >= 1;
        if (_btnCollect.Visible) _btnCollect.Text = $"Собрать +{GameConfig.FormatNum(em)}💎 +{GameConfig.FormatNum(ore)}⛏";
    }

    private void RefreshAll()
    {
        var s = _store.State;
        _hudKeep.Text = $"Б{s.Buildings.GetValueOrDefault("keep", 1)}";
        _hudEm.Text = GameConfig.FormatNum(s.Emeralds);
        _hudOre.Text = GameConfig.FormatNum(s.Ore);
        _hudTickets.Text = s.Tickets.ToString();
        _btnDevTop.Visible = !s.DevButtonHidden;
        _bDevBtn.Visible = !s.DevButtonHidden;
        int freeTotal = _store.GetTotalFreeCases();
        _navCases.Text = freeTotal > 0 ? $"Кейсы ({freeTotal})" : "Кейсы";

        var rates = _store.GetPassiveRates();
        _baseRate.Text = $"+{rates.EmPerSec:0.0}💎/с • +{rates.OrePerSec:0.0}⛏/с";
        UpdateHarvestButton();

        // Stage strip
        var st = _store.GetSelectedStage();
        var cp = _store.GetStageProgress(st.Id);
        float el = cp?.Elapsed ?? 0f;
        _stageTitle.Text = st.Name + (s.Difficulty == "heroic" ? " (Героик)" : "");
        _stageSub.Text = cp != null ? $"{GameConfig.FormatTime(el)} / 06:00 • Ур.{cp.Level}" : $"00:00 / 06:00 • {st.Desc}";
        _stageBar.Value = Math.Clamp(el / st.Duration * 100f, 0f, 100f);
        _btnPlay.Text = cp != null ? $"ДАЛЬШЕ\n{GameConfig.FormatTime(el)}" : "В БОЙ!";
        _btnResetStage.Visible = cp != null;

        // Quest bar
        var q = _store.GetCurrentQuest();
        _questTitle.Text = $"{q.Label} ({q.Current}/{q.Target})";
        _questBar.Value = Math.Clamp((float)q.Current / Math.Max(1, q.Target) * 100f, 0f, 100f);
        _questReward.Text = $"Награда: +{q.RewardEm}💎 +{q.RewardOre}⛏{(q.RewardTicket > 0 ? $" +{q.RewardTicket}🎫" : "")}{(q.RewardCase != null ? " +кейс" : "")}";
        _btnClaimQuest.Disabled = !q.Ready;
        _btnClaimQuest.Text = q.Ready ? "Забрать!" : "Ждём";

        // Buildings
        ClearChildren(_buildingsBox);
        foreach (var b in GameConfig.Buildings)
        {
            int lv = s.Buildings.GetValueOrDefault(b.Id);
            var cost = _store.GetBuildingCost(b.Id);
            bool can = cost != null && s.Emeralds >= cost.Value.Emeralds && s.Ore >= cost.Value.Ore;
            var card = PixelTheme.MakeCard(PixelTheme.Cream);
            var r = new HBoxContainer(); r.AddThemeConstantOverride("separation", 8);
            r.AddChild(PixelTheme.MakeIcon(b.Icon, 34));
            var info = new VBoxContainer { SizeFlagsHorizontal = SizeFlags.ExpandFill };
            info.AddChild(PixelTheme.MakeLabel($"{b.Name} (Ур. {lv})", 13));
            info.AddChild(PixelTheme.MakeLabel(b.Desc, 10, Color.FromHtml("#6C5239")));
            var btn = PixelTheme.MakeBtn(cost != null ? $"{cost.Value.Emeralds}💎{(cost.Value.Ore > 0 ? $" {cost.Value.Ore}⛏" : "")}" : "МАКС", can ? PixelTheme.Emerald : PixelTheme.Oak, Colors.White, 11, 36);
            btn.Disabled = !can;
            btn.Pressed += () => { if (_store.UpgradeBuilding(b.Id)) { _audio.LevelUp(); ShowToast($"{b.Name} → Ур.{_store.State.Buildings[b.Id]}"); } };
            r.AddChild(info); r.AddChild(btn); card.AddChild(r); _buildingsBox.AddChild(card);
        }

        // Hero tab
        var hs = _store.GetHeroStats();
        _heroPreview.Texture = PixelArtFactory.GetHero(Math.Max(0, _store.GetEquippedTier("weapon")), _store.GetEquippedTier("armor"), _store.GetEquippedTier("helmet"), 0);
        _heroStatsLbl.Text = $"Урон: {hs.Dmg}   ОЗ: {hs.MaxHp}\nСкорость: {hs.AtkSpeed:0.00}/с\nКрит: {hs.Crit}%   Защ: {hs.Armor}";

        ClearChildren(_equipRow);
        foreach (string slot in GameConfig.SlotOrder)
        {
            var it = _store.GetItemById(s.Equipped.GetValueOrDefault(slot));
            var box = PixelTheme.MakeCard(it != null ? GameConfig.Rarities[it.Tier].Bg : PixelTheme.Cream, it != null ? GameConfig.Rarities[it.Tier].Frame : PixelTheme.WoodOut, 4);
            box.SizeFlagsHorizontal = SizeFlags.ExpandFill;
            var cv = new VBoxContainer();
            var tr = new TextureRect { Texture = PixelArtFactory.GetItem(slot, it?.Tier ?? 0), CustomMinimumSize = new Vector2(34, 34), ExpandMode = TextureRect.ExpandModeEnum.IgnoreSize, StretchMode = TextureRect.StretchModeEnum.KeepAspectCentered, TextureFilter = CanvasItem.TextureFilterEnum.Nearest, Modulate = it != null ? Colors.White : new Color(1, 1, 1, 0.3f) };
            cv.AddChild(tr);
            cv.AddChild(PixelTheme.MakeLabel(it != null ? GameConfig.Rarities[it.Tier].Short : GameConfig.Slots[slot].Label, 10, null, HorizontalAlignment.Center));
            cv.AddChild(PixelTheme.MakeLabel(it != null ? $"+{_store.GetItemStatValue(it)}" : "-", 10, Color.FromHtml("#167A34"), HorizontalAlignment.Center));
            box.AddChild(cv); _equipRow.AddChild(box);
        }

        ClearChildren(_invGrid);
        foreach (var it in s.Inventory.OrderByDescending(i => i.Tier))
        {
            var rDef = GameConfig.Rarities[it.Tier];
            var btn = PixelTheme.MakeBtn(rDef.Short, rDef.Bg, PixelTheme.WoodOut, 9, 44);
            btn.Icon = PixelArtFactory.GetItem(it.Slot, it.Tier);
            btn.ExpandIcon = true;
            btn.Pressed += () => { _store.EquipItem(it.Id); _audio.Click(); };
            _invGrid.AddChild(btn);
        }

        ClearChildren(_petsBox);
        foreach (var p in GameConfig.Pets)
        {
            bool unl = s.UnlockedPets.Contains(p.Id);
            bool act = s.ActivePetId == p.Id;
            int lv = s.PetLevels.GetValueOrDefault(p.Id, 1);
            bool baseOk = s.Buildings.GetValueOrDefault("keep", 1) >= p.UnlockBaseLv;
            var up = unl ? _store.GetPetUpgradeCost(p.Id) : null;
            var card = PixelTheme.MakeCard(act ? Color.FromHtml("#DCFCE7") : PixelTheme.Cream);
            var r = new HBoxContainer(); r.AddThemeConstantOverride("separation", 8);
            r.AddChild(PixelTheme.MakeIcon(p.Icon, 34));
            var info = new VBoxContainer { SizeFlagsHorizontal = SizeFlags.ExpandFill };
            info.AddChild(PixelTheme.MakeLabel($"{p.Name}{(unl ? $" Ур.{lv}" : "")}", 13));
            info.AddChild(PixelTheme.MakeLabel(p.Desc, 10, Color.FromHtml("#6C5239")));
            r.AddChild(info);
            if (!unl)
            {
                var bb = PixelTheme.MakeBtn(baseOk ? $"{p.UnlockCost}💎" : $"База {p.UnlockBaseLv}", baseOk && s.Emeralds >= p.UnlockCost ? PixelTheme.Emerald : PixelTheme.Oak, Colors.White, 11, 34);
                bb.Disabled = !(baseOk && s.Emeralds >= p.UnlockCost);
                bb.Pressed += () => { if (_store.BuyPet(p.Id)) { _audio.Legendary(); ShowToast($"{p.Name} открыт!"); } };
                r.AddChild(bb);
            }
            else
            {
                if (!act) { var eb = PixelTheme.MakeBtn("Взять", PixelTheme.Diamond, PixelTheme.WoodOut, 11, 30); eb.Pressed += () => { _store.EquipPet(p.Id); _audio.Click(); }; r.AddChild(eb); }
                var ub = PixelTheme.MakeBtn(up != null ? $"▲{up.Value.Emeralds}💎" : "МАКС", up != null && s.Emeralds >= up.Value.Emeralds && s.Ore >= up.Value.Ore ? PixelTheme.Emerald : PixelTheme.Oak, Colors.White, 10, 30);
                ub.Disabled = !(up != null && s.Emeralds >= up.Value.Emeralds && s.Ore >= up.Value.Ore);
                ub.Pressed += () => { _store.UpgradePet(p.Id); _audio.Emerald(); };
                r.AddChild(ub);
            }
            card.AddChild(r); _petsBox.AddChild(card);
        }

        ClearChildren(_heroUpBox);
        foreach (var u in GameConfig.HeroUpgrades)
        {
            int lv = s.HeroUpgrades.GetValueOrDefault(u.Id);
            var cost = _store.GetHeroUpgradeCost(u.Id);
            bool can = s.Emeralds >= cost.Emeralds && s.Ore >= cost.Ore;
            var card = PixelTheme.MakeCard(PixelTheme.Cream);
            var r = new HBoxContainer(); r.AddThemeConstantOverride("separation", 8);
            r.AddChild(PixelTheme.MakeIcon(u.Icon, 32));
            var info = new VBoxContainer { SizeFlagsHorizontal = SizeFlags.ExpandFill };
            info.AddChild(PixelTheme.MakeLabel($"{u.Name} (Ур. {lv})", 13));
            info.AddChild(PixelTheme.MakeLabel(u.Desc, 10, Color.FromHtml("#6C5239")));
            var btn = PixelTheme.MakeBtn($"{cost.Emeralds}💎 {cost.Ore}⛏", can ? PixelTheme.Emerald : PixelTheme.Oak, Colors.White, 11, 34);
            btn.Disabled = !can;
            btn.Pressed += () => { if (_store.BuyHeroUpgrade(u.Id)) _audio.Emerald(); };
            r.AddChild(info); r.AddChild(btn); card.AddChild(r); _heroUpBox.AddChild(card);
        }

        // Cases tab
        ClearChildren(_casesBox);
        foreach (var c in GameConfig.Cases)
        {
            bool unl = _store.IsCaseUnlocked(c);
            int free = s.FreeCases.GetValueOrDefault(c.Id);
            var reqSt = c.RequireStageCleared != null ? GameConfig.Stages.FirstOrDefault(x => x.Id == c.RequireStageCleared) : null;
            string lockTxt = !unl ? $"Нужна База Ур.{c.UnlockBaseLv}{(reqSt != null && !s.ClearedStages.Contains(reqSt.Id) ? $" и победа в «{reqSt.Name}»" : "")}" : "";
            var card = PixelTheme.MakeCard(c.Bg);
            var cv = new VBoxContainer(); cv.AddThemeConstantOverride("separation", 5);
            var r = new HBoxContainer(); r.AddThemeConstantOverride("separation", 8);
            r.AddChild(PixelTheme.MakeIcon(c.Icon, 42));
            var info = new VBoxContainer { SizeFlagsHorizontal = SizeFlags.ExpandFill };
            info.AddChild(PixelTheme.MakeLabel($"{c.Name}{(free > 0 ? $" (×{free} беспл.)" : "")}", 14));
            if (!unl) info.AddChild(PixelTheme.MakeLabel(lockTxt, 10, Color.FromHtml("#B71C1C")));
            var eff = _store.GetEffectiveCaseWeights(c); float tot = eff.Sum();
            string odds = string.Join(" • ", eff.Select((w, idx) => w > 0 ? $"{GameConfig.Rarities[idx].Rarity[..4]}. {(int)MathF.Round(w / tot * 100)}%" : "").Where(x => x != ""));
            info.AddChild(PixelTheme.MakeLabel(odds, 10, Color.FromHtml("#4E3421")));
            r.AddChild(info); cv.AddChild(r);
            var act = new HBoxContainer(); act.AddThemeConstantOverride("separation", 6);
            if (free > 0) { var fb = PixelTheme.MakeBtn($"Открыть беспл. (×{free})", PixelTheme.Emerald, Colors.White, 12, 36); fb.SizeFlagsHorizontal = SizeFlags.ExpandFill; fb.Pressed += () => OpenCaseModal(c.Id, true); act.AddChild(fb); }
            var bb = PixelTheme.MakeBtn(unl ? $"За {c.Price} 💎" : $"База Ур.{c.UnlockBaseLv}", unl && s.Emeralds >= c.Price ? PixelTheme.Gold : PixelTheme.Oak, unl && s.Emeralds >= c.Price ? PixelTheme.WoodOut : Colors.White, 12, 36);
            bb.SizeFlagsHorizontal = SizeFlags.ExpandFill; bb.Disabled = !(unl && s.Emeralds >= c.Price);
            bb.Pressed += () => OpenCaseModal(c.Id, false);
            act.AddChild(bb); cv.AddChild(act); card.AddChild(cv); _casesBox.AddChild(card);
        }

        // Games tab
        ClearChildren(_gamesBox);
        foreach (var mg in GameConfig.MiniGames)
        {
            bool unl = s.Buildings.GetValueOrDefault("keep", 1) >= mg.UnlockBaseLv;
            bool can = unl && (s.Tickets > 0 || mg.Id == "mine");
            var card = PixelTheme.MakeCard(PixelTheme.Cream);
            var r = new HBoxContainer(); r.AddThemeConstantOverride("separation", 8);
            r.AddChild(PixelTheme.MakeIcon(mg.Icon, 40));
            var info = new VBoxContainer { SizeFlagsHorizontal = SizeFlags.ExpandFill };
            info.AddChild(PixelTheme.MakeLabel(mg.Name, 14));
            info.AddChild(PixelTheme.MakeLabel(mg.Desc, 10, Color.FromHtml("#6C5239")));
            var btn = PixelTheme.MakeBtn(!unl ? $"База {mg.UnlockBaseLv}" : s.Tickets > 0 ? "Играть 1🎫" : "Беспл.", can ? PixelTheme.Emerald : PixelTheme.Oak, Colors.White, 12, 36);
            btn.Disabled = !can; btn.Pressed += () => OpenMiniGame(mg.Id, mg.Name);
            r.AddChild(info); r.AddChild(btn); card.AddChild(r); _gamesBox.AddChild(card);
        }
    }

    private void LaunchBattle(StageDef stage)
    {
        _battleOverlay.Visible = true;
        _bSpeedBtn.Text = "1x";
        _audio.PlayBattleMusic();
        _battle.StartBattle(_store, _audio, stage, _store.GetStageProgress(stage.Id));
    }

    private void UpdateBattleHud(BattleHudSnapshot h)
    {
        float left = Math.Max(0f, h.Duration - h.Elapsed);
        _bTimer.Text = h.BossName != null ? "БОСС" : GameConfig.FormatTime(left);
        _bLoot.Text = $"{h.Emeralds}💎 {h.Ore}⛏ {h.CasesCount}🎁";
        _bXpBar.Value = Math.Clamp(h.Xp / Math.Max(1f, h.XpNeed) * 100f, 0f, 100f);
        _bLvlTxt.Text = $"Ур. {h.Level}";
        _bCombo.Visible = h.Combo >= 2; _bCombo.Text = $"×{h.Combo}";
        _bFuryBar.Value = Math.Clamp(h.Fury, 0f, 100f);
        _furyTint.Visible = h.FuryActive;
        _bMilestone.Text = h.Milestone;
        _bBossName.Visible = h.BossName != null; _bBossBar.Visible = h.BossName != null;
        if (h.BossName != null) { _bBossName.Text = h.BossName; _bBossBar.Value = h.BossHpPct * 100f; }
        _bHpBar.Value = Math.Clamp(h.Hp / Math.Max(1f, h.MaxHp) * 100f, 0f, 100f);
        _bHpTxt.Text = $"{(int)MathF.Ceiling(h.Hp)} / {(int)h.MaxHp}";
        _lowHpTint.Visible = h.Hp / Math.Max(1f, h.MaxHp) < 0.32f;
        _bDashBtn.Disabled = h.DashCd > 0.05f;
        _bDashBtn.Text = h.DashCd > 0.05f ? $"{h.DashCd:0.0}с" : "⚡\nРЫВОК";
    }

    private void RenderBattleSkills(Dictionary<string, int> perks)
    {
        ClearChildren(_bSkills);
        foreach (var (id, lv) in perks)
        {
            string icon = GameConfig.Perks.FirstOrDefault(p => p.Id == id)?.Icon ?? "sword";
            var b = PixelTheme.MakeBtn(lv >= 6 ? "★" : lv.ToString(), new Color(0.17f, 0.11f, 0.07f, 0.85f), Color.FromHtml("#FFE14D"), 10, 30);
            b.Icon = PixelArtFactory.Get(icon); b.ExpandIcon = true; b.CustomMinimumSize = new Vector2(36, 30);
            _bSkills.AddChild(b);
        }
    }

    private void OpenStagesModal()
    {
        OpenModal($"Карты ({GameConfig.Stages.Length} уровней • 6 мин)");
        var diffRow = new HBoxContainer(); diffRow.AddThemeConstantOverride("separation", 6);
        var bNorm = PixelTheme.MakeBtn("Обычный ×1", _store.State.Difficulty == "normal" ? PixelTheme.Emerald : PixelTheme.Cream, _store.State.Difficulty == "normal" ? Colors.White : PixelTheme.WoodOut, 12, 34);
        var bHero = PixelTheme.MakeBtn("🔥 Героический ×1.65", _store.State.Difficulty == "heroic" ? PixelTheme.Danger : PixelTheme.Cream, _store.State.Difficulty == "heroic" ? Colors.White : PixelTheme.WoodOut, 12, 34);
        bNorm.SizeFlagsHorizontal = SizeFlags.ExpandFill; bHero.SizeFlagsHorizontal = SizeFlags.ExpandFill;
        bNorm.Pressed += () => { _store.SetDifficulty("normal"); OpenStagesModal(); };
        bHero.Pressed += () => { _store.SetDifficulty("heroic"); OpenStagesModal(); };
        diffRow.AddChild(bNorm); diffRow.AddChild(bHero); _modalBody.AddChild(diffRow);

        for (int idx = 0; idx < GameConfig.Stages.Length; idx++)
        {
            var st = GameConfig.Stages[idx];
            bool unl = _store.IsStageUnlocked(st.Id);
            bool sel = _store.State.SelectedStageId == st.Id;
            var stagePerks = GameConfig.GetStagePerks(st.Id);
            var card = PixelTheme.MakeCard(PixelTheme.Cream);
            var r = new HBoxContainer(); r.AddThemeConstantOverride("separation", 8);
            var sw = new ColorRect { Color = st.Swatch, CustomMinimumSize = new Vector2(34, 34) };
            var info = new VBoxContainer { SizeFlagsHorizontal = SizeFlags.ExpandFill };
            info.AddChild(PixelTheme.MakeLabel($"#{idx + 1} {st.Name}", 13));
            info.AddChild(PixelTheme.MakeLabel(unl ? $"06:00 • {st.Desc}" : $"Нужна База Ур.{st.UnlockBaseLv} или пройти прошлую", 10, unl ? Color.FromHtml("#6C5239") : Color.FromHtml("#B71C1C")));
            if (stagePerks.Length > 0)
            {
                string perkNames = string.Join(", ", stagePerks.Select(p => p.Name));
                info.AddChild(PixelTheme.MakeLabel($"✨ 5 способн.: {perkNames}", 9, Color.FromHtml("#6D28D9")));
            }
            var btn = PixelTheme.MakeBtn(sel ? "Выбрано" : unl ? "Выбрать" : "Закрыто", sel ? PixelTheme.Gold : PixelTheme.Emerald, sel ? PixelTheme.WoodOut : Colors.White, 11, 34);
            btn.Disabled = !unl; btn.Pressed += () => { _store.SelectStage(st.Id); CloseModal(); };
            r.AddChild(sw); r.AddChild(info); r.AddChild(btn); card.AddChild(r); _modalBody.AddChild(card);
        }
    }

    private void OpenLevelUpModal(List<PerkChoice> choices)
    {
        OpenModal("Новый уровень!");
        foreach (var p in choices)
        {
            string tag = p.IsEvo ? " ★ ЭВОЛЮЦИЯ" : $" Ур.{p.CurLv}→{p.NextLv}{(p.IsNewTier && p.CurLv == 0 ? " НОВОЕ!" : "")}";
            var btn = PixelTheme.MakeBtn($"{p.Name}{tag}\n{p.Desc}", p.IsEvo ? Color.FromHtml("#E9D5FF") : PixelTheme.Cream, PixelTheme.WoodOut, 12, 54);
            btn.Icon = PixelArtFactory.Get(p.Icon); btn.ExpandIcon = true;
            btn.Pressed += () => { _audio.Click(); _modalRoot.Visible = false; _battle.ApplyPerk(p.Id); };
            _modalBody.AddChild(btn);
        }
        var reroll = PixelTheme.MakeBtn("🎲 Переброс (15 💎)", PixelTheme.Gold, PixelTheme.WoodOut, 12, 38);
        reroll.Pressed += () => { var next = _battle.RerollPerks(); if (next != null) OpenLevelUpModal(next); else ShowToast("Не хватает 15💎!"); };
        _modalBody.AddChild(reroll);
    }

    private void OpenPauseModal()
    {
        OpenModal("Пауза");
        var res = PixelTheme.MakeBtn("Продолжить бой", PixelTheme.Emerald, Colors.White, 14, 42);
        res.Pressed += CloseModal;
        var ret = PixelTheme.MakeBtn("На базу (сохранить точку)", PixelTheme.Oak, Colors.White, 13, 40);
        ret.Pressed += () => { _modalRoot.Visible = false; _battle.Retreat(); };
        _modalBody.AddChild(res); _modalBody.AddChild(ret);
    }

    private void OpenSummaryModal(BattleResult res)
    {
        OpenModal(res.Victory ? "Карта пройдена!" : res.Retreated ? "Точка сохранена" : "Поражение");
        _modalBody.AddChild(PixelTheme.MakeLabel($"Убито мобов: {res.Kills}\nИзумруды: +{res.Emeralds}💎  Руда: +{res.Ore}⛏  Кейсы: +{res.CasesCount}", 13, null, HorizontalAlignment.Center));
        if (!res.Victory && res.Checkpoint != null && res.Checkpoint.Elapsed >= 5f)
            _modalBody.AddChild(PixelTheme.MakeLabel($"Точка сохранения: {GameConfig.FormatTime(res.Checkpoint.Elapsed)} / 06:00", 12, Color.FromHtml("#14532D"), HorizontalAlignment.Center));
        if (res.Victory && res.NextStage != null)
        {
            var nb = PixelTheme.MakeBtn($"Далее: {res.NextStage.Name} →", PixelTheme.Emerald, Colors.White, 13, 42);
            nb.Pressed += () => { _modalRoot.Visible = false; LaunchBattle(res.NextStage); };
            _modalBody.AddChild(nb);
        }
        var back = PixelTheme.MakeBtn("На базу и прокачаться", PixelTheme.Oak, Colors.White, 13, 40);
        back.Pressed += () => { _modalRoot.Visible = false; _battleOverlay.Visible = false; _audio.PlayMenuMusic(); RefreshAll(); };
        _modalBody.AddChild(back);
    }

    private void OpenCaseModal(string caseId, bool useFree)
    {
        var res = _store.OpenCase(caseId, useFree);
        if (res == null) { ShowToast("Не хватает изумрудов!"); return; }

        OpenModal(res.CaseDef.Name);
        int seq = _caseAnimSeq;
        _audio.CaseLatch();

        var spinCard = PixelTheme.MakeCard(res.CaseDef.Bg, PixelTheme.WoodOut, 12);
        var spinBox = new VBoxContainer(); spinBox.AddThemeConstantOverride("separation", 6);
        var spinIcon = new TextureRect
        {
            Texture = PixelArtFactory.Get(res.CaseDef.Icon),
            CustomMinimumSize = new Vector2(72, 72),
            ExpandMode = TextureRect.ExpandModeEnum.IgnoreSize,
            StretchMode = TextureRect.StretchModeEnum.KeepAspectCentered,
            TextureFilter = CanvasItem.TextureFilterEnum.Nearest,
        };
        var spinLbl = PixelTheme.MakeLabel("Открываем кейс...", 14, PixelTheme.WoodOut, HorizontalAlignment.Center);
        spinBox.AddChild(spinIcon);
        spinBox.AddChild(spinLbl);
        spinCard.AddChild(spinBox);
        _modalBody.AddChild(spinCard);

        bool revealed = false;
        void ShowReveal()
        {
            if (revealed || seq != _caseAnimSeq) return;
            revealed = true;
            _audio.CaseReveal(res.Item.Tier);
            ClearChildren(_modalBody);

            var rDef = GameConfig.Rarities[res.Item.Tier];
            var sDef = GameConfig.Slots[res.Item.Slot];
            var pas = GameConfig.GetPassiveBonus(res.Item.Slot, res.Item.Tier);

            var card = PixelTheme.MakeCard(rDef.Bg, rDef.Frame, 12);
            var cv = new VBoxContainer(); cv.AddThemeConstantOverride("separation", 6);
            var tr = new TextureRect { Texture = PixelArtFactory.GetItem(res.Item.Slot, res.Item.Tier), CustomMinimumSize = new Vector2(72, 72), ExpandMode = TextureRect.ExpandModeEnum.IgnoreSize, StretchMode = TextureRect.StretchModeEnum.KeepAspectCentered, TextureFilter = CanvasItem.TextureFilterEnum.Nearest };
            cv.AddChild(tr);
            cv.AddChild(PixelTheme.MakeLabel(rDef.Rarity, 14, rDef.Frame, HorizontalAlignment.Center));
            cv.AddChild(PixelTheme.MakeLabel($"{GameConfig.GetTierLabel(res.Item.Tier, res.Item.Slot)} {sDef.Label}", 16, null, HorizontalAlignment.Center));
            cv.AddChild(PixelTheme.MakeLabel($"+{_store.GetItemStatValue(res.Item)} {sDef.StatLabel}{(res.AutoEquipped ? " • Надето!" : "")}", 13, Color.FromHtml("#167A34"), HorizontalAlignment.Center));
            if (pas != null) cv.AddChild(PixelTheme.MakeLabel(pas.Label, 12, Color.FromHtml("#7C3AED"), HorizontalAlignment.Center));
            cv.AddChild(PixelTheme.MakeLabel($"+{res.BonusOre} руды{(res.BonusTicket > 0 ? " • +1 билет!" : "")}", 11, Color.FromHtml("#6C5239"), HorizontalAlignment.Center));
            card.AddChild(cv); _modalBody.AddChild(card);

            var again = PixelTheme.MakeBtn("Открыть ещё", PixelTheme.Gold, PixelTheme.WoodOut, 13, 38);
            bool hasFree = _store.State.FreeCases.GetValueOrDefault(caseId) > 0;
            again.Disabled = !hasFree && _store.State.Emeralds < res.CaseDef.Price;
            again.Pressed += () => OpenCaseModal(caseId, hasFree);
            var ok = PixelTheme.MakeBtn("Забрать", PixelTheme.Emerald, Colors.White, 13, 38);
            ok.Pressed += CloseModal;
            _modalBody.AddChild(again); _modalBody.AddChild(ok);
        }

        var skipBtn = PixelTheme.MakeBtn("Пропустить", PixelTheme.Oak, Colors.White, 12, 34);
        skipBtn.Pressed += ShowReveal;
        _modalBody.AddChild(skipBtn);

        // Escalating roulette spin (~0.85s) with case tick SFX
        float[] delays = { 0.08f, 0.16f, 0.24f, 0.33f, 0.43f, 0.54f, 0.67f, 0.82f };
        for (int s = 0; s < delays.Length; s++)
        {
            int step = s;
            var timer = GetTree().CreateTimer(delays[s]);
            timer.Timeout += () =>
            {
                if (revealed || seq != _caseAnimSeq) return;
                int randTier = _rng.Next(GameConfig.Rarities.Length);
                string randSlot = GameConfig.SlotOrder[_rng.Next(GameConfig.SlotOrder.Length)];
                var rDef = GameConfig.Rarities[randTier];
                spinIcon.Texture = PixelArtFactory.GetItem(randSlot, randTier);
                spinLbl.Text = $"{rDef.Rarity}...";
                spinLbl.AddThemeColorOverride("font_color", rDef.Frame);
                spinCard.AddThemeStyleboxOverride("panel", PixelTheme.Box(rDef.Bg, rDef.Frame, 3, 8, 12, 12));
                _audio.CaseTick(step);
            };
        }
        var revealTimer = GetTree().CreateTimer(0.95f);
        revealTimer.Timeout += ShowReveal;
    }

    private void OpenOfflineModal(OfflineReport r)
    {
        OpenModal("С возвращением!");
        _modalBody.AddChild(PixelTheme.MakeLabel($"Прошло ~{Math.Max(1, (int)(r.ElapsedSec / 60))} мин.\nФерма и шахта накопили:\n+{r.Emeralds}💎  +{r.Ore}⛏", 13, null, HorizontalAlignment.Center));
        var btn = PixelTheme.MakeBtn("Забрать", PixelTheme.Emerald, Colors.White, 14, 42);
        btn.Pressed += () => { _store.CollectStored(); _audio.Emerald(); CloseModal(); };
        _modalBody.AddChild(btn);
    }

    private void OpenMiniGame(string id, string title)
    {
        if (_store.SpendTicketOrFreeMine(id) == null) { ShowToast("Нет билетов!"); return; }
        OpenModal(title);
        _mgArena = new MiniGameArena();
        _mgArena.StartGame(_store, _audio, id);
        var resLbl = PixelTheme.MakeLabel("", 13, Color.FromHtml("#167A34"), HorizontalAlignment.Center); resLbl.Visible = false;
        _mgArena.Finished += msg => { resLbl.Text = msg; resLbl.Visible = true; };
        _modalBody.AddChild(_mgArena);
        _modalBody.AddChild(resLbl);
        var ok = PixelTheme.MakeBtn("Готово", PixelTheme.Oak, Colors.White, 13, 36);
        ok.Pressed += CloseModal;
        _modalBody.AddChild(ok);
    }

    private void OpenDevModal()
    {
        if (_battle.Running && _battleOverlay.Visible) _battle.SetPaused(true);
        OpenModal("🛠 Режим разработчика");

        var g = new GridContainer { Columns = 2 };
        g.AddThemeConstantOverride("h_separation", 6); g.AddThemeConstantOverride("v_separation", 6);
        void AddDev(string txt, Color bg, Action fn)
        {
            var b = PixelTheme.MakeBtn(txt, bg, bg == PixelTheme.Gold || bg == PixelTheme.Diamond ? PixelTheme.WoodOut : Colors.White, 11, 36);
            b.SizeFlagsHorizontal = SizeFlags.ExpandFill;
            b.Pressed += () => { fn(); _audio.Click(); };
            g.AddChild(b);
        }

        if (_battle.Running && _battleOverlay.Visible)
        {
            AddDev(_battle.GodMode ? "🛡 Бог: ВКЛ" : "🛡 Бог: ВЫКЛ", _battle.GodMode ? PixelTheme.Diamond : PixelTheme.Oak, () => { _battle.GodMode = !_battle.GodMode; OpenDevModal(); });
            AddDev($"Скорость: {_battle.SpeedMult}x", PixelTheme.Gold, () => { _bSpeedBtn.Text = $"{_battle.ToggleSpeed()}x"; OpenDevModal(); });
            AddDev("⏩ +30 сек", PixelTheme.Diamond, () => { _battle.DevJumpToTime(_battle.Elapsed + 30f); CloseModal(); });
            AddDev("МБ1 (02:00)", PixelTheme.Oak, () => { _battle.DevJumpToTime(120f); CloseModal(); });
            AddDev("МБ2 (04:00)", PixelTheme.Oak, () => { _battle.DevJumpToTime(240f); CloseModal(); });
            AddDev("👑 Босс (06:00)", PixelTheme.Gold, () => { _battle.DevJumpToTime(_battle.Stage.Duration); CloseModal(); });
            AddDev("⚔️ Элита", PixelTheme.Gold, () => { _battle.DevSpawnElite(); CloseModal(); });
            AddDev("⚠ Окружение", PixelTheme.Oak, () => { _battle.DevSpawnSwarm(); CloseModal(); });
            AddDev("🔥 Ярость", PixelTheme.Gold, () => { _battle.DevFullFury(); CloseModal(); });
            AddDev("❤ Фулл ОЗ", PixelTheme.Emerald, () => { _battle.DevFullHeal(); CloseModal(); });
            AddDev("💣 Убить всех", PixelTheme.Oak, () => { _battle.DevKillAll(); CloseModal(); });
            AddDev("★ Эволюция всех", PixelTheme.Diamond, () => { _battle.DevEvolveAll(); OpenDevModal(); });
            AddDev("✨ 5 способн. карты", PixelTheme.Gold, () => { _battle.DevGrantStagePerks(); OpenDevModal(); });
            AddDev("⬆ +1 Ур. (перки)", PixelTheme.Emerald, () => { _modalRoot.Visible = false; _battle.DevForceLevelUp(1); });
            AddDev("⬆ +3 Ур.", PixelTheme.Emerald, () => { _battle.DevForceLevelUp(3); CloseModal(); });
            _modalBody.AddChild(g);

            _modalBody.AddChild(PixelTheme.MakeLabel($"Выдать способность ({GameConfig.Perks.Length} всего):", 12));
            var sg = new GridContainer { Columns = 2 };
            sg.AddThemeConstantOverride("h_separation", 4); sg.AddThemeConstantOverride("v_separation", 4);
            foreach (var p in GameConfig.Perks)
            {
                int lv = _battle.Perks.GetValueOrDefault(p.Id);
                var sb = PixelTheme.MakeBtn($"{p.Name} ({(lv >= 6 ? "★" : lv)})", p.StageId == _battle.Stage.Id ? Color.FromHtml("#EDE9FE") : PixelTheme.Cream, PixelTheme.WoodOut, 10, 32);
                sb.Icon = PixelArtFactory.Get(p.Icon); sb.ExpandIcon = true;
                sb.SizeFlagsHorizontal = SizeFlags.ExpandFill;
                sb.Pressed += () => { _battle.DevGivePerk(p.Id); OpenDevModal(); };
                sg.AddChild(sb);
            }
            _modalBody.AddChild(sg);
        }
        else
        {
            AddDev("+1000💎 +500⛏", PixelTheme.Emerald, () => { _store.DevAddResources(); ShowToast("DEV: +1000💎 +500⛏ +10🎫"); });
            AddDev("+2 всех кейсов", PixelTheme.Gold, () => { _store.DevAddAllCases(2); ShowToast("DEV: +2 всех кейсов"); });
            AddDev("База +1 Ур.", PixelTheme.Diamond, () => { _store.DevUpgradeKeep(false); });
            AddDev("Макс. База 15", PixelTheme.Diamond, () => { _store.DevUpgradeKeep(true); });
            AddDev("Все карты", PixelTheme.Oak, () => { _store.DevUnlockAllStages(); });
            AddDev("Все питомцы", PixelTheme.Emerald, () => { _store.DevUnlockAllPets(); });
            AddDev("Мифик сет", PixelTheme.Gold, () => { _store.DevGrantMythicSet(); });
            AddDev("Вып. задание", PixelTheme.Emerald, () => { _store.DevCompleteQuest(); });
            AddDev("+1ч офлайн", PixelTheme.Oak, () => { _store.DevSimulateOffline(3600); });
            AddDev("Скрыть 🛠", PixelTheme.Oak, () => { _store.SetDevButtonHidden(true); CloseModal(); ShowToast("5 тапов по v:... вернёт 🛠"); });
            _modalBody.AddChild(g);
        }
    }
}
