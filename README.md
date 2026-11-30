# companion-module-streampulse

Bitfocus Companion module for [StreamPulse](https://github.com/jarbochov/StreamPulse). It builds buttons for timers, goals, alerts and sessions without typing URLs or JSON.

## Develop

```
npm install
npm run package
```

Load it in Companion as a developer module (point Companion's module dev path at this folder's parent), then add a "StreamPulse" connection.

**Versus Studio:** actions for scores, clock/race control (start, pause, reset, per-runner finish, None), swap sides, queue and Save Progress; variables `matchup_title`, `matchup_c1_score`, `matchup_c1_time`, `matchup_clock` and more; feedbacks for clock running and runner finished.

**Tier Maker Studio:** actions to start votes on specific or next unranked items, freeze/lock voting without placing, lock & place consensus into tier, cancel votes, reset item placements, and load template presets; variables for `tier_voting`, `tier_vote_status`, `tier_item`, `tier_votes`, `tier_consensus`, `tier_agreement`, `tier_time`, `tier_title`; feedbacks for `tier_voting_active`, `tier_vote_locked`, and `tier_consensus_tier`; button presets for starting votes, locking votes, placing consensus, and cancelling votes.

**Variable Sets:** assign and cycle entries, manage slots and queues, and control shared rotation. Linked entry and Linked entries role fields follow their links without changing target slots. For a Tracker, choose a discovered tracker item, an owner entry ID or occupied slot, then set, toggle or step its level. Reset a tracker for one entry/slot or all owners. Item tiers determine levels; the field maximum is used when an item has no tiers. Per-set variables, feedbacks and rotation presets follow live state.

Set individual entry fields or `enabled` / `inGroup` / `label` properties, atomically step counter/number fields, and add or remove entries with the Variable Set entry actions. **Update entry** applies a JSON patch to one entry, never the whole roster. Values and expected values follow the discovered field's storage type: scalar fields are strings, roster flags booleans, linked lists ordered arrays and trackers objects. Optional expected values guard against concurrent changes; conflicts and dependency-blocked deletions are logged without retrying or overwriting. See `companion/HELP.md` for typed examples and endpoint contracts.

**Display Library / Inventory:** create reusable Inventory designs in StreamPulse at `/variable-displays.html`, then place the same design in Custom Overlay Builder as a `data-display` element. The design owns catalog presentation, ordering, groups, flow grid or fixed cells; each placement owns its source. For example, two placements can follow the same Schedule entry's P1 and P2 linked Person roles, each reading that Person's matching catalog Tracker without changing Person slots. Use existing **Variable Set: Tracker set level**, **toggle**, **step level** and **reset** buttons on the Person set, targeting each Person's entry ID for independent progress. Companion does not automatically resolve the placement's Schedule/role source; a slot target means the current Person in that Person-set slot, not the Schedule slot. See `companion/HELP.md` for setup. Design editing stays in StreamPulse; no display-definition polling or extra Companion controls are needed.

**Display Library / Tables, Badges & Bingo:** reusable table, badge, and Bingo card designs are built in Display Library and placed as Saved Displays. Tables show ordered Variable Set rows and linked role fields; badge design editing has moved out of the overlay inspector. Existing Variable Set assignment/advance/group controls change the displayed data; existing Tracker actions still operate inventory progress. Saved Display Library **Bingo** cards are discovered automatically and controlled via **Display Library: Bingo card toggle / shuffle / reset** (`display_bingo_control`, with confirmation required for shuffle/reset).

**Variable Groups & Fonts:** grouped StreamPulse placeholders use `{{var.theme.accent}}` (lowercase group namespace plus variable name). Module variable labels show this discovered `key` and refresh when groups change; Companion IDs remain `var_<API-name>` and value/counter/list actions still take the unprefixed API name, e.g. `accent`. Moving a variable or renaming its group changes its StreamPulse placeholder/Number-binding path without aliases or automatic reference rewrites. Ungrouped and set-generated paths are unchanged. Existing value actions can update font families; no extra polling or group actions are needed.

**Date, time and duration variables:** use the existing **Variables: Set a value** action to set static date, time, local date-time or duration strings (for example `45m` or `1:30:00`). These values are not timers. Linked entries and Trackers remain Variable Set fields.

**Trivia Studio:** start a selected question, reveal, navigate, reset played marks, shuffle, load packs, or vote. Phase feedback and question/vote/countdown variables follow the server's live state; correct-answer variables stay empty until reveal. Disabling Chat Voting in StreamPulse also silences automatic trivia announcements.

Trivia's saved Reveal Delay waits after the countdown reaches zero; voting closes at zero while the phase remains `question` until reveal. Auto-Advance Delay separately holds the revealed answer. The Companion Reveal action always reveals immediately, bypassing a pending delay.

**Clear Current Question** hides the overlay without resetting played marks. New Start actions and presets default to duration zero, inheriting the studio duration for every question; existing positive duration overrides remain explicit overrides. StreamPulse's **Randomize Choices** toggle shuffles live choices while preserving the correct answer; letter votes follow the displayed order.

**Speaker Badges:** select a badge by overlay and layer; update its name, avatar URL/media-library path, handle, pronouns, call-in location or status label; select its OBS audio input by exact name; show, hide or toggle the avatar, handle, pronouns, call-in mode and location. Updates preserve other badge fields and styling. Per-badge identity/visibility variables and feedbacks accompany ready-to-use detail-toggle presets. Speaker discovery refreshes every 30 seconds; live overlay changes also arrive over WebSocket.

**OBS health:** connection, connecting, connection status, Scene Sync enablement, current program scene, active motion engine and last error variables, plus connection/Scene Sync feedbacks and status presets. These use the existing `/api/status` snapshot, not extra OBS polling. OBS audio works for speaker badges without enabling Scene Sync; high-frequency audio meters are not exposed as Companion variables.

**OBS Border, Pattern, and Layout/Aspect Studios:** activate a default border or pattern profile, assign one to an OBS source and optional scene, toggle Border standby, smoothly apply a saved **OBS Layout Studio** scene layout preset (`obs_layout_apply`), or morph/cycle a source's aspect ratio (`obs_layout_aspect`: `cycle`, `native`, `16:9`, `4:3`, `1:1`, `4:5`, `9:16`, `21:9` with transition duration). Profile and layout lists refresh on discovery and live WebSocket updates.

**OBS Layout source states:** apply, cycle, or toggle independent saved states using `obs_source_state_apply`, `obs_source_state_cycle`, and `obs_source_state_toggle`. Choices identify scene, source, item ID, and state. Cycling uses the selected reference state to identify the item and follows its saved drag order; toggle states must target the same scene, container, and item ID. `obs_source_state_active` feedback reflects matching live state, including multiple simultaneous matches. The `obs_source_states_*` variables expose enabled/OBS connection status, saved state count, and counts of active, modified, transitioning, and unavailable items. Source state status and choices refresh through shared polling.

Design incoming motion with **States → Motion** in StreamPulse; From/To and timeline playback are local previews, while Companion always starts from the actual live item. These actions also apply saved **Fade** states: fade this item out, swap its pose while hidden, then fade it back in. Live Fade requires the current `streampulse-aspect.lua` downloaded from StreamPulse and reloaded in **OBS → Tools → Scripts**. Check `capabilities.itemFade` in `/api/obs-layout/source-states/status` for readiness/reason. Missing/outdated helpers fail the action instead of silently falling back; Move/Cut do not require the helper.

**Credit Suite:** live playback transport (`play`, `pause`, `toggle`, `restart`, `stop`), active project switching, section marker or timestamp jumping, and playback speed control (`0.25x`–`4x`), backed by real-time `credit-suite-update` / `credit-suite-transport` WebSocket sync, `credit_suite_*` variables, `credit_suite_playing` / `credit_suite_active_project` feedbacks, and ready-to-use **Credit Suite** presets.

**Operator Mode & Runbooks:** switch active Operator Mode preset boards live (`operator_profile_select`), toggle/check/uncheck runbook cues by 1-based index or item ID (`operator_runbook_toggle`), and reset runbook checkmarks with confirmation (`operator_runbook_reset`). Variables `operator_profile_id`, `operator_profile`, and `operator_runbooks_count`, feedback `operator_profile_active`, and **Operator** presets stay synchronized over `operator-update` and `operator-runbooks-update`.

**Multiplayer Bingo (LAN):** toggle board flags (`locked`, `hidden`, `fourCorners`, `confirmCalls`), focus player cards (`multiplayer_bingo_focus`), reset/shuffle boards (`multiplayer_bingo_board`), call/unmark prompts as Host Caller (`multiplayer_bingo_call`), switch prompt packs with confirmation (`multiplayer_bingo_pack_select`), and confirm or dismiss pending player calls (`multiplayer_bingo_pending`). Variables `multiplayer_bingo_*`, `mp_bingo_four_corners`, `mp_bingo_confirm_calls`, and `mp_bingo_pending_count`, matching feedbacks (including `mp_bingo_pending_calls` for flashing pending-call alerts), and **Multiplayer Bingo** presets follow live state without exposing player LAN tokens.

**Standalone Variables (Toggle, Select, Tags):** in addition to numbers, text, and lists, control `toggle`, `select`, and `tags` variables with **Variables: Toggle boolean or tag** (`variable_toggle`), **Variables: Cycle select variable (next / prev)** (`variable_select_step`), and **Variables: Clear all tags** (`variable_tags_clear`).

**Session subscribers:** `chat_subscribers` includes new and returning subscribers recorded by updated StreamPulse from native Twitch EventSub or SocialStream Ninja. No shared chat message is required for native notifications; nearby duplicate notifications share one count. The variable name is unchanged.

Updated StreamPulse coalesces same-viewer subscription notifications for two minutes without blocking other viewers. Native Twitch gift batches retain their full count; SSN only enriches pending gift alerts while native delivery is active, avoiding duplicate or recipient-as-giver alerts. Queue/replay actions and variable IDs are unchanged; old history is not rewritten.

Prime alert selection uses native Twitch chat announcements (`is_prime`) or SSN's explicit Prime subscription announcements, not ambiguous native tier `1000`. With announcement delivery available, basic events still update counts/goals immediately, but renewals alert when announced/shared rather than silently. Native chat announcements use `user:read:chat`; SSN remains a source of subscription details. No module actions or variable IDs change.

**Historical alert repair:** updated StreamPulse provides administrative `POST /api/alerts/history/correct` with dry-run, full-record conflict checks, JSON backup and original-record audit. This only repairs saved event metadata/duplicate markers; it does not replay, change counts/rules/queue or send live updates. Refresh Studio/OBS queue dock after repair. Duplicate event replay is blocked; explicit canonical event replay uses corrected data, while recent/exact-alert replay still uses the separate original playback history. This maintenance operation has no GET trigger, module action or new variable; use StreamPulse's in-app Docs/API preview/apply procedure, not a live replay button.

**Credits gift attribution:** alert-history repair does not change credits data. Administrative `POST /api/gift-subs/correct` separately previews/applies a backed-up transfer from the incorrect giver to the true giver in current-session and lifetime stats. It preserves total gifts and unrelated historical gifts; no alerts/actions replay. It sends a normal chat snapshot only. Refresh existing OBS credits sources/previews afterward, especially stats-based credits. Follow the in-app Docs/API expected-record and local-date bucket procedure. No GET trigger, module action or variable ID is added; existing total-gift variables remain unchanged.

**Community insights:** the `community_insights_status` variable and matching status feedback report `off`, `scanning`, `ready`, `error` or `unavailable`. Status is checked every 30 seconds; tracking and chat messages remain configured in StreamPulse. No individual dossier data is exposed through these controls.

Stream title and category variables keep showing current Twitch channel metadata while offline. Session title/category history on updated StreamPulse is live-only, beginning once at the actual broadcast start.

**Milestone estimates:** `milestone_stream_estimate_days`, `milestone_hours_estimate_days` and `milestone_chatters_estimate_days` show approximate days to the next goal based on recent pace. They are empty when there is no estimate.

**Action Search Organization:** All actions feature clear category prefixes (`Alerts:`, `Overlay:`, `Speaker Badge:`, `Tier Maker:`, `Polls:`, `Poll Tournament:`, `Versus:`, `Tournament:`, `Randomizer:`, `Chat Bot:`, `Variables:`, `Variable Set:`, `Timer:`, `Goal:`, `Production:`, `Session:`, `Server:`, `OBS Studio:`, `Credit Suite:`, `Operator:`, `Multiplayer Bingo:`, `Display Library:`) and contiguous grouping so related commands appear together when searching or scrolling in Companion.

**Numbers:** counter controls support Number variables, saved steps, bounds, precision and explicit reset values. Existing Counter buttons remain compatible; display formatting stays in StreamPulse overlays.

Runner finish, toggle, and reset actions address the selected runner explicitly, including runners 2–4. Existing button configurations do not need to change.

**Poll Tournament library:** save the active bracket as a reusable template, save a progress checkpoint, load saved history/checkpoints, or create a fresh bracket from a template. Load/create buttons require an explicit confirmation option and a library ID; see `companion/HELP.md` for the ID workflow. Library data is fetched only when needed by an action, not added to background polling.

**Poll overlay element:** StreamPulse's **Poll** element prefers an active native poll, then native results for `resultsSeconds`, then the latest external Twitch poll. It is not Twitch-only. Existing Companion **Polls:** actions control native StreamPulse polls; the overlay's Twitch fallback does not turn them into Twitch poll controls.

Live state uses WebSocket updates with HTTP fallback at the configured polling interval. Related alert/media updates coalesce over 100 ms; HTTP requests run in batches of at most four. With WebSocket connected, background refreshes run at five times the polling interval. Discovery lists, presets, chatbot and speakers refresh every 30 seconds; actions force a discovery refresh. Optional endpoint failures preserve their previous values, and stale responses cannot overwrite newer events or a reconfigured connection.

The `Alerts: Fire alert or announcement` action calls `POST /api/alerts/trigger` (pick a rule or announcement, optional text override). The `Alerts: Replay last alert` action (`alert_replay_last`) supports replaying the last `1`–`50` alerts from history (configurable `count`, default `1`). The `Alerts: mute display` action, `alerts_muted` variable and feedback follow `POST /api/alerts/mute` (for panic buttons). Randomizer actions inherit Studio/overlay settings unless overridden, and support wheel, roller, or card-deck modes, 4/6/8/10-second durations, winner auto-hide after 8/15/30 seconds or never, on-screen button visibility/phrase presets, custom phrases, and winner text. Randomizer presets show the last-used mode and spin duration. See `src/` for details.

This module is for personal use and isn't submitted to Bitfocus's module list. The Bitfocus CI workflows were removed because they require yarn; restore them from the template if you publish it.

## Releasing

Bump `version` in `package.json`, commit, then push a matching tag (for example `v0.1.0`). The Release workflow builds the module package and attaches the `.tgz` to a GitHub release. Submitting to Bitfocus is manual.
