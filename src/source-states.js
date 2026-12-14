function sourceStateChoices(snapshot) {
	const states = snapshot?.states || []
	return states.length
		? states.map((state) => ({
				id: state.id,
				label: `${state.sceneName} / ${state.sourceName} [${state.sceneItemId}] — ${state.name || state.id}`,
			}))
		: [{ id: '', label: '(no source states found)' }]
}

function sourceStateSourceChoices(snapshot) {
	const states = snapshot?.states || []
	const bySource = new Map()
	for (const state of states) {
		if (!state?.sourceName) continue
		if (!bySource.has(state.sourceName)) bySource.set(state.sourceName, new Set())
		if (state.sceneName) bySource.get(state.sourceName).add(state.sceneName)
	}
	const names = [...bySource.keys()].sort((a, b) => a.localeCompare(b))
	return names.length
		? names.map((sourceName) => {
				const count = bySource.get(sourceName).size
				return { id: sourceName, label: `${sourceName} (${count} scene${count === 1 ? '' : 's'})` }
			})
		: [{ id: '', label: '(no sources with saved states)' }]
}

function sourceStateNameChoices(snapshot) {
	const states = snapshot?.states || []
	const names = [...new Set(states.map((state) => String(state?.name || '').trim()).filter(Boolean))].sort((a, b) =>
		a.localeCompare(b),
	)
	return names.length
		? names.map((name) => ({ id: name, label: name }))
		: [{ id: '', label: '(no state names found)' }]
}

function sameTarget(a, b) {
	return (
		a.sceneName === b.sceneName &&
		(a.containerName || a.sceneName) === (b.containerName || b.sceneName) &&
		a.sceneItemId === b.sceneItemId &&
		a.sourceName === b.sourceName
	)
}

function stateOption(snapshot, id, label) {
	const choices = sourceStateChoices(snapshot)
	return { id, type: 'dropdown', label, choices, default: choices[0].id }
}

function sourceOption(snapshot, id = 'source', label = 'OBS Source') {
	const choices = sourceStateSourceChoices(snapshot)
	return { id, type: 'dropdown', label, choices, default: choices[0].id, allowCustom: true }
}

function stateNameOption(snapshot, id, label) {
	const choices = sourceStateNameChoices(snapshot)
	return { id, type: 'dropdown', label, choices, default: choices[0].id, allowCustom: true }
}

function sceneScopeOption(snapshot, defaultValue = 'active') {
	const sceneNames = [
		...new Set((snapshot?.states || []).map((state) => String(state?.sceneName || '').trim()).filter(Boolean)),
	].sort((a, b) => a.localeCompare(b))
	return {
		id: 'scene',
		type: 'dropdown',
		label: 'Target Scene',
		choices: [
			{ id: 'active', label: 'Current Live Scene (Program)' },
			{ id: 'all', label: 'All Scenes Containing Source' },
			...sceneNames.map((sceneName) => ({ id: sceneName, label: `Scene: ${sceneName}` })),
		],
		default: defaultValue,
		allowCustom: true,
	}
}

function animationOption() {
	return {
		id: 'animation',
		type: 'dropdown',
		label: 'Animation',
		choices: [
			{ id: 'auto', label: 'Auto (matching transition or default)' },
			{ id: 'default', label: 'Default animation only' },
		],
		default: 'auto',
	}
}

function sourceStateActions(self, run) {
	const snapshot = self.state.obsSourceStates
	const option = (id, label) => stateOption(snapshot, id, label)
	return {
		obs_source_state_apply: {
			name: 'OBS Layout: Apply source state',
			description: 'Apply a saved state to its OBS scene item.',
			options: [option('id', 'Source state'), animationOption()],
			callback: ({ options }) =>
				run(() => {
					if (!options.id) throw new Error('Select a source state first')
					return self.api.sourceStateApply(options.id, options.animation)
				})(),
		},
		obs_source_state_cycle: {
			name: 'OBS Layout: Cycle source state',
			description:
				'Cycle through saved states for an OBS source across all scenes containing it, on the current live scene, or on a specific scene.',
			options: [
				sourceOption(snapshot),
				sceneScopeOption(snapshot, 'all'),
				{
					id: 'dir',
					type: 'dropdown',
					label: 'Direction',
					choices: [
						{ id: 'next', label: 'Next' },
						{ id: 'prev', label: 'Previous' },
					],
					default: 'next',
				},
				animationOption(),
			],
			callback: ({ options }) =>
				run(() => {
					if (!['next', 'prev'].includes(options.dir)) throw new Error('Select a valid direction')
					const source = String(options.source || '').trim()
					if (!source && options.id) {
						return self.api.sourceStateCycle(options.id, options.dir, options.animation)
					}
					if (!source) throw new Error('Select or enter an OBS source first')
					return self.api.sourceStateCycleBySource(source, options.dir, options.scene || 'all', options.animation)
				})(),
		},
		obs_source_state_toggle: {
			name: 'OBS Layout: Toggle source states',
			description: 'Toggle between two saved states for the same OBS scene item.',
			options: [option('a', 'State A'), option('b', 'State B'), animationOption()],
			callback: ({ options }) =>
				run(() => {
					if (!options.a || !options.b) throw new Error('Select both source states first')
					const states = self.state.obsSourceStates?.states || []
					const a = states.find((state) => state.id === options.a)
					const b = states.find((state) => state.id === options.b)
					if (a && b && !sameTarget(a, b)) throw new Error('Source states must target the same scene item and source')
					return self.api.sourceStateToggle(options.a, options.b, options.animation)
				})(),
		},
		obs_source_state_apply_active: {
			name: 'OBS Layout: Apply source state on active scene',
			description: 'Apply a named state for a source on whichever OBS scene is currently live, across all scenes, or on a specific scene.',
			options: [
				sourceOption(snapshot),
				stateNameOption(snapshot, 'name', 'State name'),
				sceneScopeOption(snapshot, 'active'),
				animationOption(),
			],
			callback: ({ options }) =>
				run(() => {
					const source = String(options.source || '').trim()
					const name = String(options.name || '').trim()
					if (!source) throw new Error('Select or enter an OBS source first')
					if (!name) throw new Error('Select or enter a state name first')
					return self.api.sourceStateApplyByName(source, name, options.scene || 'active', options.animation)
				})(),
		},
		obs_source_state_toggle_active: {
			name: 'OBS Layout: Toggle source states on active scene',
			description: 'Toggle between two named states for a source on whichever OBS scene is currently live, across all scenes, or on a specific scene.',
			options: [
				sourceOption(snapshot),
				stateNameOption(snapshot, 'nameA', 'State A name'),
				stateNameOption(snapshot, 'nameB', 'State B name'),
				sceneScopeOption(snapshot, 'active'),
				animationOption(),
			],
			callback: ({ options }) =>
				run(() => {
					const source = String(options.source || '').trim()
					const nameA = String(options.nameA || '').trim()
					const nameB = String(options.nameB || '').trim()
					if (!source) throw new Error('Select or enter an OBS source first')
					if (!nameA || !nameB) throw new Error('Select or enter both state names first')
					return self.api.sourceStateToggleByName(source, nameA, nameB, options.scene || 'active', options.animation)
				})(),
		},
	}
}

function sourceStateActive(self, id) {
	if (self.state.online === false || !id) return false
	const snapshot = self.state.obsSourceStates
	const state = snapshot?.states?.find((entry) => entry.id === id)
	return !!state && (snapshot.items || []).some((item) => sameTarget(state, item) && item.activeStateIds?.includes(id))
}

function sourceStateActiveByName(self, sourceName, stateName) {
	if (self.state.online === false) return false
	const source = String(sourceName || '').trim()
	const name = String(stateName || '').trim().toLowerCase()
	if (!source || !name) return false
	const snapshot = self.state.obsSourceStates
	const liveScene = String(snapshot?.currentSceneName || self.state.obsLayout?.currentProgramScene || '').trim()
	if (!liveScene) return false
	const matches = (snapshot?.states || []).filter(
		(entry) =>
			entry.sceneName === liveScene &&
			entry.sourceName === source &&
			String(entry.name || '').trim().toLowerCase() === name,
	)
	if (!matches.length) return false
	return matches.some((state) =>
		(snapshot.items || []).some((item) => sameTarget(state, item) && item.activeStateIds?.includes(state.id)),
	)
}

module.exports = {
	sourceStateChoices,
	sourceStateSourceChoices,
	sourceStateNameChoices,
	stateOption,
	sourceOption,
	stateNameOption,
	sourceStateActions,
	sourceStateActive,
	sourceStateActiveByName,
}
