function sourceStateChoices(snapshot) {
	const states = snapshot?.states || []
	return states.length
		? states.map((state) => ({
				id: state.id,
				label: `${state.sceneName} / ${state.sourceName} [${state.sceneItemId}] — ${state.name || state.id}`,
			}))
		: [{ id: '', label: '(no source states found)' }]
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
	const option = (id, label) => stateOption(self.state.obsSourceStates, id, label)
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
			description: 'Cycle through states for the reference state’s item in saved order.',
			options: [
				option('id', 'Reference state (identifies the target item)'),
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
					if (!options.id) throw new Error('Select a reference source state first')
					if (!['next', 'prev'].includes(options.dir)) throw new Error('Select a valid direction')
					return self.api.sourceStateCycle(options.id, options.dir, options.animation)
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
	}
}

function sourceStateActive(self, id) {
	if (self.state.online === false || !id) return false
	const snapshot = self.state.obsSourceStates
	const state = snapshot?.states?.find((entry) => entry.id === id)
	return !!state && (snapshot.items || []).some((item) => sameTarget(state, item) && item.activeStateIds?.includes(id))
}

module.exports = { sourceStateChoices, stateOption, sourceStateActions, sourceStateActive }
