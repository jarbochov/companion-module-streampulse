const pollPresetChoices = (self) => {
	const list = (self.state.pollPresets || []).map((p) => ({
		id: p.id,
		label: `${p.title || p.name || p.id} (${(p.choices || []).length} choices)`,
	}))
	return [{ id: '', label: '(Custom Poll — enter question & choices below)' }, ...list]
}

module.exports = function (self, run) {
	return {
		poll_start: {
			name: 'Polls: Start poll (preset or custom)',
			description: 'Launch an audience poll from a saved preset or custom question & choices',
			options: [
				{
					id: 'preset',
					type: 'dropdown',
					label: 'Poll Preset',
					choices: pollPresetChoices(self),
					default: '',
				},
				{
					id: 'title',
					type: 'textinput',
					label: 'Custom Question / Title (used if no preset selected, or to override)',
					default: '',
					useVariables: true,
				},
				{
					id: 'choices',
					type: 'textinput',
					label: 'Choices (comma-separated, e.g. Yes, No, Maybe)',
					default: 'Option 1, Option 2',
					useVariables: true,
					isVisibleExpression: `$(options:preset) == ''`,
				},
				{
					id: 'duration',
					type: 'number',
					label: 'Duration (seconds)',
					default: 60,
					min: 15,
					max: 1800,
				},
				{
					id: 'blind',
					type: 'checkbox',
					label: 'Blind Voting (hide percentages until poll ends)',
					default: false,
				},
				{
					id: 'subMultiplier',
					type: 'checkbox',
					label: '2x Subscriber Vote Weight',
					default: false,
				},
				{
					id: 'usePresetSettings',
					type: 'checkbox',
					label: 'Use preset duration, blind voting and subscriber weight',
					default: false,
					isVisibleExpression: `$(options:preset) != ''`,
				},
			],
			callback: async ({ options }) =>
				run(async () => {
					const preset = (self.state.pollPresets || []).find((p) => p.id === options.preset)
					const customTitle = (await self.parseVariablesInString(options.title || '')).trim()
					if (preset) {
						const parseDuration = (val, fallback) => {
							if (val !== undefined && val !== null && val !== '' && Number.isFinite(Number(val))) {
								return Math.max(0, Number(val))
							}
							return fallback
						}
						const presetDur = parseDuration(preset.duration, 60)
						const duration = options.usePresetSettings ? presetDur : parseDuration(options.duration, presetDur)
						return self.api.pollCreate({
							title: customTitle || preset.title || preset.name || 'Poll',
							choices: preset.choices || [],
							duration,
							blind: options.usePresetSettings
								? !!preset.blind
								: options.blind !== undefined
									? !!options.blind
									: !!preset.blind,
							subMultiplier: options.usePresetSettings
								? Number(preset.subMultiplier) || 1
								: options.subMultiplier
									? 2
									: Number(preset.subMultiplier) || 1,
							numberVoting: preset.numberVoting !== false,
							keywordVoting: preset.keywordVoting !== false,
							allowVoteChange: !!preset.allowVoteChange,
							celebration: preset.celebration,
						})
					}
					const rawChoices = await self.parseVariablesInString(options.choices || '')
					const choices = rawChoices
						.split(',')
						.map((c) => c.trim())
						.filter(Boolean)
						.map((title) => ({ title }))
					const customDuration =
						options.duration !== undefined && options.duration !== null && options.duration !== '' && Number.isFinite(Number(options.duration))
							? Math.max(0, Number(options.duration))
							: 60
					return self.api.pollCreate({
						title: customTitle || 'Chat Poll',
						choices: choices.length >= 2 ? choices : [{ title: 'Option 1' }, { title: 'Option 2' }],
						duration: customDuration,
						blind: !!options.blind,
						subMultiplier: options.subMultiplier ? 2 : 1,
					})
				})(),
		},
		poll_voting_rules: {
			name: 'Polls: Set live voting rules',
			description: 'Set accepted chat votes and vote changes on the active poll and any linked tournament',
			options: [
				{ id: 'numberVoting', type: 'checkbox', label: 'Accept bare numbers', default: true },
				{ id: 'keywordVoting', type: 'checkbox', label: 'Accept natural keywords', default: true },
				{ id: 'allowVoteChange', type: 'checkbox', label: 'Allow vote changes', default: false },
			],
			callback: async ({ options }) =>
				run(() =>
					self.api.pollSettings({
						numberVoting: !!options.numberVoting,
						keywordVoting: !!options.keywordVoting,
						allowVoteChange: !!options.allowVoteChange,
					}),
				)(),
		},
		poll_control: {
			name: 'Polls: End, extend or cancel active poll',
			description: 'End the active poll and crown a winner, add time to the timer, or cancel voting',
			options: [
				{
					id: 'action',
					type: 'dropdown',
					label: 'Action',
					choices: [
						{ id: 'end', label: 'End Poll & Crown Winner' },
						{ id: 'extend', label: 'Extend Poll Timer (+seconds)' },
						{ id: 'cancel', label: 'Cancel / Dismiss Poll' },
					],
					default: 'end',
				},
				{
					id: 'seconds',
					type: 'number',
					label: 'Seconds to Add',
					default: 30,
					min: 5,
					max: 600,
					isVisibleExpression: `$(options:action) == 'extend'`,
				},
			],
			callback: async ({ options }) =>
				run(() => {
					if (options.action === 'extend') return self.api.pollExtend(Number(options.seconds) || 30)
					if (options.action === 'cancel') return self.api.pollCancel()
					return self.api.pollEnd()
				})(),
		},
		poll_tournament_create_from_template: {
			name: 'Poll Tournament: Create fresh bracket from template',
			description:
				'Replaces the current bracket with fresh entrants and settings. Requires confirmation; blocked while a linked vote runs.',
			options: [
				{
					id: 'selectedTemplate',
					type: 'dropdown',
					label: 'Saved poll tournament template',
					choices: [
						{ id: '', label: '(select a template or enter an ID)' },
						...(self.state.pollTournamentPresets || []).map((preset) => ({
							id: preset.id,
							label: preset.name || preset.title || preset.id,
						})),
					],
					default: '',
				},
				{
					id: 'id',
					type: 'textinput',
					label: 'Manual / variable template ID override (optional)',
					default: '',
					useVariables: true,
				},
				{
					id: 'confirm',
					type: 'checkbox',
					label: 'I confirm this button may replace the current poll bracket',
					default: false,
				},
			],
			callback: async ({ options }) =>
				run(async () => {
					if (options.confirm !== true) throw new Error('Confirm replacing the current poll bracket before creating.')
					const id =
						(await self.parseVariablesInString(options.id || '')).trim() ||
						String(options.selectedTemplate || '').trim()
					if (!id) throw new Error('A poll tournament template ID is required.')
					const result = await self.api.tournamentPresets(true)
					const preset = ((result && result.presets) || []).find((p) => p.id === id)
					if (!preset) throw new Error(`Poll tournament template not found: ${id}`)
					const body = {}
					for (const key of [
						'title',
						'entrants',
						'format',
						'logo',
						'logoSize',
						'matchDuration',
						'blind',
						'subMultiplier',
						'numberVoting',
						'keywordVoting',
						'allowVoteChange',
						'celebration',
						'announceChat',
						'roundRobinLegs',
						'pointsSystem',
						'pointsPerWin',
						'pointsPerDraw',
						'pointsPerLoss',
						'allowDraws',
					]) {
						if (preset[key] !== undefined) body[key] = preset[key]
					}
					return self.api.tournamentPost(
						'/create',
						{ ...body, progressionMode: 'vote', scoringType: 'points', bestOf: 0, isPoll: true },
						true,
					)
				})(),
		},
		poll_tournament_restore: {
			name: 'Poll Tournament: Load saved bracket / checkpoint',
			description:
				'Replaces the current bracket. Requires confirmation; blocked while any vote runs. Unfinished matches need a new vote.',
			options: [
				{
					id: 'id',
					type: 'textinput',
					label: 'Saved bracket / checkpoint ID (from /api/polls/tournament/history)',
					default: '',
					useVariables: true,
				},
				{
					id: 'confirm',
					type: 'checkbox',
					label: 'I confirm this button may replace the current poll bracket',
					default: false,
				},
			],
			callback: async ({ options }) =>
				run(async () => {
					if (options.confirm !== true) throw new Error('Confirm replacing the current poll bracket before loading.')
					const id = (await self.parseVariablesInString(options.id || '')).trim()
					if (!id) throw new Error('A saved bracket / checkpoint ID is required.')
					return self.api.tournamentPost('/history/restore', { id }, true)
				})(),
		},
		poll_tournament_save_checkpoint: {
			name: 'Poll Tournament: Save progress checkpoint',
			description: 'Save bracket progress without interrupting a running vote. Individual voters are not saved.',
			options: [
				{
					id: 'name',
					type: 'textinput',
					label: 'Checkpoint name (optional)',
					default: '',
					useVariables: true,
				},
			],
			callback: async ({ options }) =>
				run(async () =>
					self.api.tournamentPost(
						'/checkpoints',
						{ name: (await self.parseVariablesInString(options.name || '')).trim() },
						true,
					),
				)(),
		},
		poll_tournament_save_template: {
			name: 'Poll Tournament: Save active bracket as template',
			description: 'Save entrants and settings for a fresh bracket later. Does not interrupt a running vote.',
			options: [
				{
					id: 'name',
					type: 'textinput',
					label: 'Template name (optional)',
					default: '',
					useVariables: true,
				},
			],
			callback: async ({ options }) =>
				run(async () =>
					self.api.tournamentPost(
						'/presets',
						{ name: (await self.parseVariablesInString(options.name || '')).trim(), fromActive: true },
						true,
					),
				)(),
		},
	}
}
