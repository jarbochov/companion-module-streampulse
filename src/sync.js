async function collect(jobs) {
	const patch = {}
	let next = 0
	let failure
	await Promise.all(
		Array.from({ length: Math.min(4, jobs.length) }, async () => {
			while (next < jobs.length) {
				const job = jobs[next++]
				try {
					Object.assign(patch, await job.run())
				} catch (error) {
					if (job.required) failure = error
				}
			}
		}),
	)
	if (failure) throw failure
	return patch
}

function jobsFor(api, groups, wanted = []) {
	const jobs = []
	const add = (group, run, required = false) => {
		if (groups.includes(group)) jobs.push({ run, required })
	}
	add('core', async () => ({ status: await api.status(), online: true }), true)
	add('core', async () => ({ timers: (await api.timers()).timers || {} }))
	add('core', async () => ({ goals: (await api.goals()).items || [] }))
	add('core', async () => {
		const data = await api.variableSets()
		return {
			variableSets: data.sets || [],
			...(Array.isArray(data.variables) ? { customVariables: data.variables } : {}),
		}
	})
	add('alerts', async () => {
		const alerts = await api.alerts()
		return { alerts: alerts.queue || null, rules: alerts.rules || [] }
	})
	add('media', async () => ({ musicOverlayVisible: (await api.musicOverlay()).visible !== false }))
	add('media', async () => ({ overlayVisibility: (await api.overlayVisibility()).overlays || [] }))
	add('media', async () => ({ slideshows: (await api.slideshows()).slideshows || [] }))
	add('media', async () => ({ videos: (await api.videos()).videos || [] }))
	add('media', async () => ({ cutouts: (await api.cutouts()).cutouts || [] }))
	add('live', async () => ({ gamePlan: await api.gamePlan() }))
	add('live', async () => ({ weather: await api.weather() }))
	add('live', async () => ({ matchup: (await api.matchup()).matchup || null }))
	add('live', async () => ({ poll: (await api.pollActive()).poll || null }))
	add('live', async () => ({ tournament: (await api.tournament(false)).tournament || null }))
	add('live', async () => ({ pollTournament: (await api.tournament(true)).tournament || null }))
	add('live', async () => ({ chatActivity: await api.chatActivity() }))
	add('live', async () => ({ obsSourceStates: await api.sourceStates().catch(() => null) }))
	add('live', async () => {
		const data = await api.request('/api/obs-layout/source-slots').catch(() => null)
		return data ? { obsSourceSlots: data } : {}
	})
	if (wanted.length) add('live', async () => ({ placeholders: await api.placeholders() }))
	add('discovery', async () => ({ overlayList: await api.overlays() }))
	add('discovery', async () => ({ communityInsights: await api.communityInsightsStatus().catch(() => null) }))
	add('discovery', async () => ({ obsBorders: await api.request('/api/obs-borders') }))
	add('discovery', async () => ({ obsPatterns: await api.request('/api/obs-patterns') }))
	add('discovery', async () => ({ obsLayout: await api.request('/api/obs-layout') }))
	add('discovery', async () => ({ creditSuite: await api.request('/api/credit-suite') }))
	add('discovery', async () => ({ operator: await api.request('/api/operator') }))
	add('discovery', async () => ({ multiplayerBingo: await api.request('/api/multiplayer-bingo/overlay') }))
	add('discovery', async () => {
		const data = await api.request('/api/variable-displays')
		const list = Array.isArray(data?.displays) ? data.displays : []
		return {
			variableDisplays: list,
			bingoDisplays: list.filter((d) => d && (d.kind === 'bingo' || d.type === 'bingo')),
			checklistDisplays: list.filter((d) => d && (d.kind === 'checklist' || d.type === 'checklist')),
			carouselDisplays: list.filter((d) => d && (d.kind === 'carousel' || d.type === 'carousel')),
			carouselState: data?.carouselState && typeof data.carouselState === 'object' ? data.carouselState : {},
			checklistState: data?.checklistState && typeof data.checklistState === 'object' ? data.checklistState : {},
			broadcastState: data?.broadcastState && typeof data.broadcastState === 'object' ? data.broadcastState : {},
		}
	})
	add('discovery', async () => ({ matchupPresets: (await api.matchupPresets()).presets || [] }))
	add('discovery', async () => ({ pollPresets: (await api.pollPresets()).presets || [] }))
	add('discovery', async () => ({ tournamentPresets: (await api.tournamentPresets(false)).presets || [] }))
	add('discovery', async () => ({ pollTournamentPresets: (await api.tournamentPresets(true)).presets || [] }))
	add('discovery', async () => {
		const bot = await api.chatbot()
		const prefix = bot.settings?.prefix || '!'
		return {
			chatChoices: [
				...(bot.commands || []).map((c) => ({ id: c.name, label: `Command: ${prefix}${c.name}` })),
				...(bot.triggers || []).map((t) => ({ id: t.name || t.id, label: `Trigger: ${t.name || t.id}` })),
				...(bot.messages || []).map((m) => ({ id: m.name || m.id, label: `Timed: ${m.name || m.id}` })),
				...['quote', 'addquote', 'delquote'].map((n) => ({ id: n, label: `Command: ${prefix}${n}` })),
			],
		}
	})
	add('randomizer', async () => ({ randomizerPresets: (await api.randomizerPresets()).presets || [] }))
	add('discovery', async () => ({ randomizerButtonPresets: (await api.randomizerButtonPresets()).presets || [] }))
	add('tier', async () => {
		const tierList = await api.tierList()
		return { tierList, tierListPresets: tierList.presets || [] }
	})
	add('trivia', async () => {
		const trivia = await api.trivia()
		const presets = (await api.triviaPresets()).presets || []
		return { trivia, triviaPresets: presets }
	})
	return jobs
}

async function overlayPatch(api, overlays, previousPages = {}, previousSpeakers = [], { speakers = false } = {}) {
	const pages = {}
	const badges = []
	const jobs = []
	for (const overlay of overlays) {
		if (overlay.pageCount > 0) {
			if (previousPages[overlay.id]) pages[overlay.id] = previousPages[overlay.id]
			jobs.push({
				run: async () => {
					pages[overlay.id] = { ...(await api.overlayPage(overlay.id)), overlayName: overlay.name }
					return {}
				},
			})
		}
		if (speakers && overlay.hasControls !== false) {
			jobs.push({
				run: async () => {
					try {
						const snapshot = await api.speakers(overlay.id)
						badges.push(
							...(snapshot.speakers || []).map((speaker) => ({
								...speaker,
								overlayId: overlay.id,
								overlayName: overlay.name,
								elementId: speaker.id,
							})),
						)
					} catch {
						badges.push(...previousSpeakers.filter((speaker) => speaker.overlayId === overlay.id))
					}
					return {}
				},
			})
		}
	}
	await collect(jobs)
	badges.sort((a, b) => `${a.overlayId}:${a.elementId}`.localeCompare(`${b.overlayId}:${b.elementId}`))
	return { pages, ...(speakers ? { speakers: badges } : {}) }
}

const { trackerChoices, entryFieldChoices } = require('./variable-sets')
const { layoutSourceChoices, layoutPlacementChoices } = require('./actions/obs-studios')

function choiceSignature(state) {
	return JSON.stringify([
		Object.values(state.timers).map((t) => [t.id, t.label]),
		state.goals.map((g) => [g.id, g.title]),
		(state.variableSets || []).map((set) => [
			set.id,
			set.name,
			set.slotsCount || 0,
			set.slotNames || [],
			(set.roster || []).map((e) => [e.id, e.label]),
		]),
		(state.customVariables || state.status?.customVars || [])
			.filter((variable) => !variable.setId)
			.map((variable) => [variable.name, variable.key, variable.type]),
		trackerChoices(state.variableSets),
		trackerChoices(state.variableSets, true),
		entryFieldChoices(state.variableSets),
		entryFieldChoices(state.variableSets, true),
		state.rules.map((r) => [r.id, r.name]),
		...['slideshows', 'videos', 'cutouts'].map((key) =>
			(state[key] || []).map((item) => [item.overlayId, item.elementId, item.name]),
		),
		state.overlayVisibility.map((o) => [o.key, o.label]),
		(state.chatChoices || []).map((c) => [c.id, c.label]),
		Object.values(state.pages).map((p) => [p.id, p.overlayName, p.pages.map((x) => [x.id, x.name])]),
		...[
			'randomizerPresets',
			'randomizerButtonPresets',
			'pollPresets',
			'matchupPresets',
			'tournamentPresets',
			'pollTournamentPresets',
			'tierListPresets',
			'triviaPresets',
		].map((key) => (state[key] || []).map((p) => [p.id, p.name || p.title])),
		(state.tierList?.items || []).map((item) => [item.id, item.name, item.tierId]),
		(state.trivia?.questions || []).map((q) => [q.id, q.question, q.done]),
		...['obsBorders', 'obsPatterns'].map((key) => [
			(state[key]?.profiles || []).map((profile) => [profile.id, profile.name]),
			state[key]?.knownSources || [],
			state[key]?.knownPatternSources || [],
			state[key]?.knownScenes || [],
			Object.entries(state[key]?.assignments || {}).map(([src, cfg]) => [
				src,
				cfg?.defaultProfileId || '',
				Object.entries(cfg?.sceneOverrides || cfg?.byScene || {}),
			]),
			Object.entries(state[key]?.sourceBackgrounds || {}).map(([src, cfg]) => [
				src,
				cfg?.mode || '',
				cfg?.standby ?? null,
				Object.entries(cfg?.sceneOverrides || {}),
			]),
		]),
		layoutSourceChoices(state),
		layoutPlacementChoices(state),
		(state.obsLayout?.layouts || []).map((layout) => [layout.id, layout.name, layout.sceneName]),
		(state.obsLayout?.sourcePools || []).map((pool) => [
			pool.id,
			pool.name,
			pool.conflictMode,
			(pool.sources || []).map((source) => source.sourceName),
		]),
		(state.obsLayout?.sourceSlots || []).map((slot) => [
			slot.id,
			slot.name,
			slot.poolId,
			slot.slotScene,
			slot.selectedSource,
			slot.emptyMode,
			slot.standbySource,
			(slot.sources || []).map((source) => source.sourceName),
		]),
		(state.obsLayout?.sourceSlotPresets || []).map((preset) => [
			preset.id,
			preset.name,
			(preset.assignments || []).map((a) => [a.slotId, a.sourceName, a.emptyMode]),
		]),
		(state.obsLayout?.sceneAudioRules || []).map((rule) => [rule.id, rule.name, rule.sceneName, rule.enabled]),
		(state.obsLayout?.framingPresets || []).map((p) => [
			p.id,
			p.sourceName,
			p.name,
			p.ratio,
			p.cropLeft,
			p.cropRight,
			p.cropTop,
			p.cropBottom,
		]),
		(state.obsSourceStates?.states || []).map((state) => [
			state.id,
			state.name,
			state.sceneName,
			state.containerName,
			state.sceneItemId,
			state.sourceName,
		]),
		(state.creditSuite?.projects || []).map((project) => [
			project.id,
			project.name,
			project.mode,
			(project.blocks || []).map((block) => [block.id, block.title, block.type, block.enabled]),
		]),
		(state.operator?.profiles || []).map((profile) => [profile.id, profile.name]),
		(state.operator?.runbooks || []).map((rb) => [
			rb.id,
			rb.name,
			(rb.items || []).map((item) => [item.id, item.text, item.done]),
		]),
		(state.multiplayerBingo?.session?.cards || []).map((card) => [card.id, card.name || card.playerName]),
		(state.multiplayerBingo?.packs || []).map((pack) => [pack.id, pack.name]),
		(state.multiplayerBingo?.activePack?.prompts || []).map((p) => (typeof p === 'string' ? p : p?.text || '')),
		(state.bingoDisplays || []).map((d) => [d.id, d.name]),
		(state.checklistDisplays || []).map((d) => [d.id, d.name]),
		(state.carouselDisplays || []).map((d) => [d.id, d.name]),
		(state.variableDisplays || []).map((d) => [d.id, d.kind || d.type || '', d.name]),
		(state.tournament?.matches || []).map((m) => [
			m.id,
			typeof m.entrant1 === 'object' ? m.entrant1?.name : m.entrant1,
			typeof m.entrant2 === 'object' ? m.entrant2?.name : m.entrant2,
			m.status,
		]),
		(state.speakers || []).map((speaker) => [speaker.overlayId, speaker.overlayName, speaker.elementId, speaker.name]),
	])
}

module.exports = { collect, jobsFor, overlayPatch, choiceSignature }
