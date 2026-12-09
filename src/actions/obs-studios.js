function profileChoices(state) {
	const profiles = state?.profiles || []
	return profiles.length
		? profiles.map((profile) => ({ id: profile.id, label: profile.name || profile.id }))
		: [{ id: '', label: '(no profiles found)' }]
}

function sourceChoices(state, inactiveId = 'none') {
	const assignments = state?.assignments || {}
	const sourceBackgrounds = state?.sourceBackgrounds || {}
	const profileNames = new Map((state?.profiles || []).map((p) => [p.id, p.name || p.id]))
	const sourceSet = new Set([
		...Object.keys(assignments),
		...Object.keys(sourceBackgrounds),
		...Object.keys(state?.sourceSceneMap || {}),
		...(Array.isArray(state?.knownSources) ? state.knownSources : []),
		...(Array.isArray(state?.knownPatternSources) ? state.knownPatternSources : []),
	])
	for (const list of Object.values(state?.sceneSources || {})) {
		if (Array.isArray(list)) list.forEach((src) => src && sourceSet.add(src))
	}
	const entries = [...sourceSet]
		.map((name) => String(name || '').trim())
		.filter(Boolean)
		.map((name) => {
			const cfg = assignments[name] || {}
			const bgCfg = sourceBackgrounds[name] || {}
			const defId = cfg.defaultProfileId || ''
			const hasDef = Boolean(defId && defId !== inactiveId && defId !== 'inherit')
			const sceneOverrides = Object.entries(cfg.sceneOverrides || cfg.byScene || {}).filter(
				([, pid]) => pid && pid !== inactiveId && pid !== 'inherit',
			)
			const standbyActive =
				bgCfg.standby === true || Object.values(bgCfg.sceneOverrides || {}).some((s) => s?.standby === true)
			const active = hasDef || sceneOverrides.length > 0 || standbyActive
			const parts = []
			if (standbyActive) parts.push('STANDBY')
			if (hasDef) parts.push(profileNames.get(defId) || defId)
			if (sceneOverrides.length === 1) {
				const [scn, pid] = sceneOverrides[0]
				parts.push(`${scn}: ${profileNames.get(pid) || pid}`)
			} else if (sceneOverrides.length > 1) {
				parts.push(`${sceneOverrides.length} scene overrides`)
			}
			const label = parts.length ? `${name} [${parts.join(' · ')}]` : name
			return { id: name, label, active }
		})
	entries.sort((a, b) => Number(b.active) - Number(a.active) || a.id.localeCompare(b.id))
	return entries.map(({ id, label }) => ({ id, label }))
}

function layoutSourceChoices(state) {
	const names = new Set([
		...sourceChoices(state?.obsBorders).map((choice) => choice.id),
		...sourceChoices(state?.obsPatterns, 'auto').map((choice) => choice.id),
		...Object.keys(state?.obsLayout?.sources || {}),
		...(state?.obsLayout?.sourceSlots || []).map((slot) => slot.slotScene),
		...(state?.obsLayout?.sourceSlots || []).flatMap((slot) => (slot.sources || []).map((source) => source.sourceName)),
	])
	return [
		{ id: '', label: '(select a source or use manual override)' },
		...[...names]
			.filter(Boolean)
			.sort((a, b) => a.localeCompare(b))
			.map((name) => ({ id: name, label: name })),
	]
}

function layoutSourceOptions(state, manualLabel) {
	return [
		{
			id: 'selectedSource',
			type: 'dropdown',
			label: 'OBS source',
			choices: layoutSourceChoices(state),
			default: '',
		},
		{
			id: 'sourceName',
			type: 'textinput',
			label: manualLabel,
			default: '',
			useVariables: true,
		},
	]
}

async function selectedLayoutSource(self, options) {
	const manual = (await self.parseVariablesInString(String(options.sourceName || ''))).trim()
	return manual || String(options.selectedSource || '').trim()
}

function layoutPlacementChoices(state) {
	const choices = new Map()
	const add = (item, sceneName) => {
		const scene = String(sceneName || item.sceneName || '').trim()
		const container = String(item.containerName || scene).trim()
		const source = String(item.sourceName || '').trim()
		if (!scene || !source || !Number.isInteger(item.sceneItemId) || item.sceneItemId < 0) return
		const id = JSON.stringify([scene, container, item.sceneItemId, source])
		choices.set(id, {
			id,
			label: `${scene}${container !== scene ? ` / ${container}` : ''} / ${source} (#${item.sceneItemId})`,
		})
	}
	for (const layout of state?.obsLayout?.layouts || []) {
		for (const item of layout.items || []) add(item, layout.sceneName)
	}
	for (const item of state?.obsSourceStates?.states || []) add(item, item.sceneName)
	return [
		{ id: '', label: '(manual scene and item)' },
		...[...choices.values()].sort((a, b) => a.label.localeCompare(b.label)),
	]
}

function slotInputChoices(state) {
	const choices = []
	for (const slot of state?.sourceSlots || []) {
		for (const source of slot.sources || []) {
			if (source.sourceName)
				choices.push({
					id: JSON.stringify([slot.id, source.sourceName]),
					label: `${slot.name || slot.id} / ${source.sourceName}`,
				})
		}
	}
	return [{ id: '', label: '(select a slot input)' }, ...choices]
}

function slotSourcePickerOptions(obsLayout) {
	const slotChoices = slotOnlyChoices(obsLayout)
	const opts = [
		{
			id: 'slot',
			type: 'dropdown',
			label: 'Source Slot',
			choices: slotChoices,
			default: slotChoices[0].id,
		},
	]
	for (const slot of obsLayout?.sourceSlots || []) {
		const choices = (slot.sources || [])
			.filter((s) => s?.sourceName)
			.map((s) => ({ id: s.sourceName, label: s.sourceName }))
		choices.push({ id: '', label: 'Hidden (content and frame off)' })
		choices.push({
			id: '__standby__',
			label: slot.standbySource ? `Standby (${slot.standbySource})` : 'Standby (keep border)',
		})
		const escapedId = String(slot.id || '').replace(/'/g, "\\'")
		opts.push({
			id: `source_${slot.id}`,
			type: 'dropdown',
			label: 'Input',
			choices,
			default: choices[0]?.id ?? '',
			isVisibleExpression: `$(options:slot) == '${escapedId}'`,
		})
	}
	return opts
}

function resolveSlotSourceSelection(options) {
	const slotId = String(options?.slot || '').trim()
	if (slotId) {
		const key = `source_${slotId}`
		if (Object.prototype.hasOwnProperty.call(options || {}, key)) {
			const raw = options[key]
			if (raw === '__standby__') return { slotId, sourceName: '', emptyMode: 'standby' }
			return { slotId, sourceName: String(raw ?? ''), emptyMode: 'hidden' }
		}
	}
	const rawSel = String(options?.selection || '')
	const separator = rawSel.indexOf('::')
	if (separator >= 1) {
		return {
			slotId: rawSel.slice(0, separator),
			sourceName: rawSel.slice(separator + 2),
			emptyMode: 'hidden',
		}
	}
	return null
}

function sceneChoices(state, inactiveId = 'none') {
	const assignments = state?.assignments || {}
	const sceneSet = new Set([
		...(Array.isArray(state?.knownScenes) ? state.knownScenes : []),
		...Object.keys(state?.sceneSources || {}),
	])
	const overrideCounts = new Map()
	for (const cfg of Object.values(assignments)) {
		for (const [scn, pid] of Object.entries(cfg?.sceneOverrides || cfg?.byScene || {})) {
			if (!scn) continue
			sceneSet.add(scn)
			if (pid && pid !== inactiveId && pid !== 'inherit') {
				overrideCounts.set(scn, (overrideCounts.get(scn) || 0) + 1)
			}
		}
	}
	const entries = [...sceneSet]
		.map((name) => String(name || '').trim())
		.filter(Boolean)
		.map((name) => {
			const count = overrideCounts.get(name) || 0
			const label = count > 0 ? `${name} [${count} active]` : name
			return { id: name, label, count }
		})
	entries.sort((a, b) => b.count - a.count || a.id.localeCompare(b.id))
	return entries.map(({ id, label }) => ({ id, label }))
}

function layoutChoices(state) {
	const layouts = state?.layouts || []
	return layouts.length
		? layouts.map((layout) => ({
				id: layout.id,
				label: layout.sceneName ? `${layout.name || layout.id} (${layout.sceneName})` : layout.name || layout.id,
			}))
		: [{ id: '', label: '(no layouts found)' }]
}

function sourceSlotChoices(state) {
	const choices = []
	for (const slot of state?.sourceSlots || []) {
		choices.push({
			id: `${slot.id}::`,
			label: `${slot.name || slot.id} — (None / Hidden)${!slot.selectedSource && slot.emptyMode !== 'standby' ? ' (current)' : ''}`,
		})
		for (const source of slot.sources || []) {
			choices.push({
				id: `${slot.id}::${source.sourceName}`,
				label: `${slot.name || slot.id} — ${source.sourceName}${slot.selectedSource === source.sourceName ? ' (current)' : ''}`,
			})
		}
	}
	return choices.length ? choices : [{ id: '', label: '(no source slots found)' }]
}

function slotOnlyChoices(state) {
	const slots = state?.sourceSlots || []
	return slots.length
		? slots.map((slot) => ({
				id: slot.id,
				label: `${slot.name || slot.id} (${slot.selectedSource || (slot.emptyMode === 'standby' ? 'Standby' : 'Hidden')})`,
			}))
		: [{ id: '', label: '(no source slots found)' }]
}

function slotPresetChoices(state) {
	const presets = state?.sourceSlotPresets || []
	const slotNameById = new Map((state?.sourceSlots || []).map((s) => [s.id, s.name || s.id]))
	return presets.length
		? presets.map((preset) => {
				const assignments = Array.isArray(preset.assignments) ? preset.assignments : []
				const base = preset.name || preset.id
				const count = `${assignments.length} slot${assignments.length === 1 ? '' : 's'}`
				const detail = preset.description
					? preset.description
					: assignments
							.slice(0, 3)
							.map(
								(a) =>
									`${slotNameById.get(a.slotId) || a.slotId}: ${a.sourceName || (a.emptyMode === 'standby' ? 'Standby' : 'Hidden')}`,
							)
							.join(', ') + (assignments.length > 3 ? ', …' : '')
				return {
					id: preset.id,
					label: detail ? `${base} [${count} · ${detail}]` : `${base} [${count}]`,
				}
			})
		: [{ id: '', label: '(no slot routing presets found)' }]
}

function framingPresetChoices(state) {
	const presets = state?.framingPresets || []
	return presets.length
		? presets.map((p) => {
				const cropTag =
					p.cropLeft || p.cropRight || p.cropTop || p.cropBottom
						? ` · Crop ${p.cropLeft || 0}/${p.cropRight || 0}/${p.cropTop || 0}/${p.cropBottom || 0}`
						: ''
				const rotTag = p.rotation ? ` · ${p.rotation}°` : ''
				const flipTag =
					p.flipH || p.flipV ? ` · Flip ${[p.flipH ? 'H' : '', p.flipV ? 'V' : ''].filter(Boolean).join('/')}` : ''
				const prefix = p.sourceName ? `${p.sourceName} — ` : 'Global — '
				return {
					id: p.id,
					label: `${prefix}${p.name} (${p.ratio || 'native'}${cropTag}${rotTag}${flipTag})`,
				}
			})
		: [{ id: '', label: '(no framing presets found)' }]
}

function profileOptions(state, label, special, inactiveId = 'none') {
	const choices = [...profileChoices(state), ...special]
	return [
		{ id: 'profile', type: 'dropdown', label, choices, default: choices[0].id },
		{
			id: 'targets',
			type: 'multidropdown',
			label: 'OBS sources (multi-select; blank = active default)',
			choices: sourceChoices(state, inactiveId),
			default: [],
			minSelection: 0,
		},
		{
			id: 'scenes',
			type: 'multidropdown',
			label: 'Scenes (optional multi-select; blank = source default)',
			choices: sceneChoices(state, inactiveId),
			default: [],
			minSelection: 0,
		},
		{
			id: 'target',
			type: 'textinput',
			label: 'Custom OBS source (optional, supports variables)',
			default: '',
			useVariables: true,
		},
		{
			id: 'scene',
			type: 'textinput',
			label: 'Custom scene override (optional, supports variables)',
			default: '',
			useVariables: true,
		},
	]
}

module.exports = function (self, run) {
	const activate =
		(domain) =>
		async ({ options }) =>
			run(async () => {
				const rawTarget = await self.parseVariablesInString(String(options.target || ''))
				const rawScene = await self.parseVariablesInString(String(options.scene || ''))
				const targets = [...(Array.isArray(options.targets) ? options.targets : []), ...rawTarget.split(',')]
					.map((v) => String(v || '').trim())
					.filter(Boolean)
				const scenes = [...(Array.isArray(options.scenes) ? options.scenes : []), ...rawScene.split(',')]
					.map((v) => String(v || '').trim())
					.filter(Boolean)
				const uniqueTargets = [...new Set(targets)]
				const uniqueScenes = [...new Set(scenes)]
				if (!uniqueTargets.length && ['auto', 'none', 'inherit'].includes(options.profile))
					throw new Error('A source is required for Auto, None or Inherit')
				if (options.profile === 'inherit' && !uniqueScenes.length) throw new Error('A scene is required for Inherit')
				const body =
					uniqueTargets.length > 1 || uniqueScenes.length > 1
						? { profileId: options.profile, sourceNames: uniqueTargets, sceneNames: uniqueScenes }
						: {
								profileId: options.profile,
								sourceName: uniqueTargets[0] || '',
								sceneName: uniqueScenes[0] || '',
							}
				return self.api.request(`/api/obs-${domain}/activate`, {
					method: 'POST',
					body,
				})
			})()
	return {
		obs_border_activate: {
			name: 'OBS Border: Activate or assign profile',
			description: 'Set the active default, or assign a profile to one or more OBS sources and optional scenes.',
			options: profileOptions(
				self.state.obsBorders,
				'Border profile',
				[
					{ id: 'none', label: 'None (source only)' },
					{ id: 'inherit', label: 'Inherit (scene override only)' },
				],
				'none',
			),
			callback: activate('borders'),
		},
		obs_pattern_activate: {
			name: 'OBS Pattern: Activate or assign profile',
			description: 'Set the active default, or assign a profile to one or more OBS sources and optional scenes.',
			options: profileOptions(
				self.state.obsPatterns,
				'Pattern profile',
				[
					{ id: 'auto', label: 'Auto (source only)' },
					{ id: 'inherit', label: 'Inherit (scene override only)' },
				],
				'auto',
			),
			callback: activate('patterns'),
		},
		obs_border_standby: {
			name: 'OBS Border: Set background standby',
			description:
				'Block or restore video with the border background on one or more OBS sources, or across a border profile.',
			options: [
				{
					id: 'targets',
					type: 'multidropdown',
					label: 'OBS sources (multi-select; blank = profile-wide)',
					choices: sourceChoices(self.state.obsBorders, 'none'),
					default: [],
					minSelection: 0,
				},
				{
					id: 'scenes',
					type: 'multidropdown',
					label: 'Scenes (optional multi-select; blank = all scenes)',
					choices: sceneChoices(self.state.obsBorders, 'none'),
					default: [],
					minSelection: 0,
				},
				{
					id: 'profile',
					type: 'dropdown',
					label: 'Border profile (used when no sources selected)',
					choices: profileChoices(self.state.obsBorders),
					default: profileChoices(self.state.obsBorders)[0].id,
				},
				{
					id: 'enabled',
					type: 'dropdown',
					label: 'Standby (block video)',
					choices: [
						{ id: 'toggle', label: 'Toggle' },
						{ id: '1', label: 'On (Block Video)' },
						{ id: '0', label: 'Off (Show Video)' },
						{ id: 'inherit', label: 'Inherit from profile (sources only)' },
					],
					default: 'toggle',
				},
				{
					id: 'mode',
					type: 'dropdown',
					label: 'Background fill override',
					choices: [
						{ id: 'keep', label: 'Keep / Profile default' },
						{ id: 'tv-static', label: 'TV Static' },
						{ id: 'person', label: 'Person Silhouette' },
						{ id: 'solid', label: 'Solid Color' },
						{ id: 'gradient', label: 'Gradient' },
						{ id: 'none', label: 'None (Transparent)' },
						{ id: 'inherit', label: 'Inherit from profile (sources only)' },
					],
					default: 'keep',
				},
				{
					id: 'target',
					type: 'textinput',
					label: 'Custom OBS source (optional, supports variables)',
					default: '',
					useVariables: true,
				},
				{
					id: 'scene',
					type: 'textinput',
					label: 'Custom scene override (optional, supports variables)',
					default: '',
					useVariables: true,
				},
			],
			callback: async ({ options }) =>
				run(async () => {
					const rawTarget = await self.parseVariablesInString(String(options.target || ''))
					const rawScene = await self.parseVariablesInString(String(options.scene || ''))
					const uniqueTargets = [
						...new Set(
							[...(Array.isArray(options.targets) ? options.targets : []), ...rawTarget.split(',')]
								.map((v) => String(v || '').trim())
								.filter(Boolean),
						),
					]
					const uniqueScenes = [
						...new Set(
							[...(Array.isArray(options.scenes) ? options.scenes : []), ...rawScene.split(',')]
								.map((v) => String(v || '').trim())
								.filter(Boolean),
						),
					]
					const mode = options.mode && options.mode !== 'keep' ? options.mode : undefined
					const body = uniqueTargets.length
						? {
								sourceNames: uniqueTargets,
								...(uniqueScenes.length ? { sceneNames: uniqueScenes } : {}),
								enabled: options.enabled,
								...(mode ? { mode } : {}),
							}
						: {
								profileId: options.profile,
								enabled: options.enabled,
								...(mode ? { mode } : {}),
							}
					return self.api.request('/api/obs-borders/standby', {
						method: 'POST',
						body,
					})
				})(),
		},
		obs_border_background: {
			name: 'OBS Border: Set background fill',
			description:
				'Change the border background fill (TV Static, Person, Solid, Gradient, None) on one or more OBS sources or a border profile.',
			options: [
				{
					id: 'mode',
					type: 'dropdown',
					label: 'Background fill',
					choices: [
						{ id: 'tv-static', label: 'TV Static' },
						{ id: 'person', label: 'Person Silhouette' },
						{ id: 'solid', label: 'Solid Color' },
						{ id: 'gradient', label: 'Gradient' },
						{ id: 'none', label: 'None (Transparent)' },
						{ id: 'inherit', label: 'Inherit from profile (sources only)' },
					],
					default: 'tv-static',
				},
				{
					id: 'standby',
					type: 'dropdown',
					label: 'Standby (block video)',
					choices: [
						{ id: 'keep', label: 'Keep current' },
						{ id: '1', label: 'On (Block Video)' },
						{ id: '0', label: 'Off (Show Video)' },
						{ id: 'toggle', label: 'Toggle' },
						{ id: 'inherit', label: 'Inherit from profile (sources only)' },
					],
					default: 'keep',
				},
				{
					id: 'targets',
					type: 'multidropdown',
					label: 'OBS sources (multi-select; blank = border profile)',
					choices: sourceChoices(self.state.obsBorders, 'none'),
					default: [],
					minSelection: 0,
				},
				{
					id: 'scenes',
					type: 'multidropdown',
					label: 'Scenes (optional multi-select)',
					choices: sceneChoices(self.state.obsBorders, 'none'),
					default: [],
					minSelection: 0,
				},
				{
					id: 'profile',
					type: 'dropdown',
					label: 'Border profile (used when no sources selected)',
					choices: profileChoices(self.state.obsBorders),
					default: profileChoices(self.state.obsBorders)[0].id,
				},
				{
					id: 'target',
					type: 'textinput',
					label: 'Custom OBS source (optional, supports variables)',
					default: '',
					useVariables: true,
				},
				{
					id: 'scene',
					type: 'textinput',
					label: 'Custom scene override (optional, supports variables)',
					default: '',
					useVariables: true,
				},
			],
			callback: async ({ options }) =>
				run(async () => {
					const rawTarget = await self.parseVariablesInString(String(options.target || ''))
					const rawScene = await self.parseVariablesInString(String(options.scene || ''))
					const uniqueTargets = [
						...new Set(
							[...(Array.isArray(options.targets) ? options.targets : []), ...rawTarget.split(',')]
								.map((v) => String(v || '').trim())
								.filter(Boolean),
						),
					]
					const uniqueScenes = [
						...new Set(
							[...(Array.isArray(options.scenes) ? options.scenes : []), ...rawScene.split(',')]
								.map((v) => String(v || '').trim())
								.filter(Boolean),
						),
					]
					if (!uniqueTargets.length && options.mode === 'inherit') {
						throw new Error('Select at least one OBS source to use Inherit')
					}
					const body = uniqueTargets.length
						? {
								sourceNames: uniqueTargets,
								...(uniqueScenes.length ? { sceneNames: uniqueScenes } : {}),
								mode: options.mode,
								standby: options.standby || 'keep',
							}
						: {
								profileId: options.profile,
								mode: options.mode,
								standby: options.standby || 'keep',
							}
					return self.api.request('/api/obs-borders/background', {
						method: 'POST',
						body,
					})
				})(),
		},
		obs_layout_apply: {
			name: 'OBS Layout: Apply scene layout',
			description:
				'Apply a saved OBS Layout Studio preset, including saved canvas-edge Show/Hide rules when visibility changes. Canvas-edge effects require the current OBS Lua helper; their timing is independent of the movement override.',
			options: [
				{
					id: 'layout',
					type: 'dropdown',
					label: 'Saved Layout',
					choices: layoutChoices(self.state.obsLayout),
					default: layoutChoices(self.state.obsLayout)[0].id,
				},
				{
					id: 'durationMs',
					type: 'number',
					label: 'Movement duration override (ms, 0 = preset default)',
					default: 0,
					min: 0,
					max: 10000,
				},
			],
			callback: async ({ options }) =>
				run(() => {
					if (!options.layout) throw new Error('Select a saved OBS layout first')
					const body = { id: options.layout }
					if (Number(options.durationMs) > 0) body.durationMs = Number(options.durationMs)
					return self.api.request('/api/obs-layout/layouts/apply', {
						method: 'POST',
						body,
					})
				})(),
		},
		obs_layout_source_slot: {
			name: 'OBS Layout: Select source slot input',
			description:
				'Switch the active input inside an OBS Layout Studio Source Slot. Pick the Source Slot first, then pick its input. The slot outer transform, border, layout motion and Source State identity remain unchanged.',
			options: slotSourcePickerOptions(self.state.obsLayout),
			callback: async ({ options }) =>
				run(() => {
					const resolved = resolveSlotSourceSelection(options)
					if (!resolved || !resolved.slotId) throw new Error('Select a configured Source Slot and input first')
					return self.api.request('/api/obs-layout/source-slots/select', {
						method: 'POST',
						body: {
							id: resolved.slotId,
							sourceName: resolved.sourceName,
							...(resolved.sourceName === '' && resolved.emptyMode === 'standby' ? { emptyMode: 'standby' } : {}),
						},
					})
				})(),
		},
		obs_layout_source_slot_mode: {
			name: 'OBS Layout: Set source slot hidden or standby',
			description:
				'Hidden removes content and frame decoration. Standby keeps the border and shows its standby background or the slot standby source. Follow audio is muted; Always on audio stays untouched. Enable Toggle to restore the previous input when pressed again.',
			options: [
				{
					id: 'slot',
					type: 'dropdown',
					label: 'Source Slot',
					choices: slotOnlyChoices(self.state.obsLayout),
					default: slotOnlyChoices(self.state.obsLayout)[0].id,
				},
				{
					id: 'mode',
					type: 'dropdown',
					label: 'Mode',
					choices: [
						{ id: 'hidden', label: 'Hidden (content and frame)' },
						{ id: 'standby', label: 'Standby (keep border)' },
					],
					default: 'hidden',
				},
				{
					id: 'toggle',
					type: 'checkbox',
					label: 'Toggle back to previous source if already in this mode',
					default: false,
				},
			],
			callback: async ({ options }) =>
				run(() => {
					if (!options.slot || !['hidden', 'standby'].includes(options.mode))
						throw new Error('Select a slot and Hidden or Standby')
					return self.api.request('/api/obs-layout/source-slots/select', {
						method: 'POST',
						body: {
							id: options.slot,
							sourceName: '',
							emptyMode: options.mode,
							...(options.toggle ? { toggle: true } : {}),
						},
					})
				})(),
		},
		obs_layout_source_slot_cycle: {
			name: 'OBS Layout: Cycle source slot input',
			description:
				'Advance or reverse to the next/previous allowed input inside an OBS Layout Studio Source Slot (respecting pool Swap/Exclusive & linked audio rules).',
			options: [
				{
					id: 'slot',
					type: 'dropdown',
					label: 'Source Slot',
					choices: slotOnlyChoices(self.state.obsLayout),
					default: slotOnlyChoices(self.state.obsLayout)[0].id,
				},
				{
					id: 'dir',
					type: 'dropdown',
					label: 'Direction',
					choices: [
						{ id: 'next', label: 'Next Input' },
						{ id: 'prev', label: 'Previous Input' },
					],
					default: 'next',
				},
				{
					id: 'includeHidden',
					type: 'checkbox',
					label: 'Include Hidden (content & frame off) in cycle',
					default: false,
				},
				{
					id: 'includeStandby',
					type: 'checkbox',
					label: 'Include Standby (keep border) in cycle',
					default: false,
				},
			],
			callback: async ({ options }) =>
				run(() => {
					if (!options.slot) throw new Error('Select a configured Source Slot first')
					return self.api.request('/api/obs-layout/source-slots/cycle', {
						method: 'POST',
						body: {
							id: options.slot,
							dir: options.dir === 'prev' ? 'prev' : 'next',
							includeHidden: Boolean(options.includeHidden),
							includeStandby: Boolean(options.includeStandby),
						},
					})
				})(),
		},
		obs_layout_source_slot_swap: {
			name: 'OBS Layout: Swap source slot inputs',
			description: 'Swap the active inputs between Slot A and Slot B directly (reconciles linked audio once).',
			options: [
				{
					id: 'slotA',
					type: 'dropdown',
					label: 'Slot A',
					choices: slotOnlyChoices(self.state.obsLayout),
					default: slotOnlyChoices(self.state.obsLayout)[0].id,
				},
				{
					id: 'slotB',
					type: 'dropdown',
					label: 'Slot B',
					choices: slotOnlyChoices(self.state.obsLayout),
					default: (slotOnlyChoices(self.state.obsLayout)[1] || slotOnlyChoices(self.state.obsLayout)[0]).id,
				},
			],
			callback: async ({ options }) =>
				run(() => {
					if (!options.slotA || !options.slotB) throw new Error('Select two configured Source Slots to swap')
					if (options.slotA === options.slotB) throw new Error('Select two different Source Slots to swap')
					return self.api.request('/api/obs-layout/source-slots/swap', {
						method: 'POST',
						body: {
							slotA: options.slotA,
							slotB: options.slotB,
						},
					})
				})(),
		},
		obs_layout_slot_preset_apply: {
			name: 'OBS Layout: Apply source slot routing preset',
			description: 'Apply a saved multi-slot routing preset (matrix snapshot) across OBS Source Slots in one action.',
			options: [
				{
					id: 'preset',
					type: 'dropdown',
					label: 'Slot Routing Preset',
					choices: slotPresetChoices(self.state.obsLayout),
					default: slotPresetChoices(self.state.obsLayout)[0].id,
				},
			],
			callback: async ({ options }) =>
				run(() => {
					if (!options.preset) throw new Error('Select a saved Source Slot routing preset first')
					return self.api.request('/api/obs-layout/source-slot-presets/apply', {
						method: 'POST',
						body: { id: options.preset },
					})
				})(),
		},
		obs_layout_aspect: {
			name: 'OBS Layout: Morph or cycle source aspect ratio',
			description:
				'Smoothly morph an OBS source to a target aspect ratio or cycle through ratios via OBS Layout & Aspect Studio.',
			options: [
				...layoutSourceOptions(self.state, 'Manual / variable source override (optional)'),
				{
					id: 'ratio',
					type: 'dropdown',
					label: 'Aspect ratio',
					choices: [
						{ id: 'cycle', label: 'Cycle Next Ratio' },
						{ id: 'native', label: 'Native (Original)' },
						{ id: '16:9', label: '16:9 (Widescreen)' },
						{ id: '4:3', label: '4:3 (Classic)' },
						{ id: '1:1', label: '1:1 (Square)' },
						{ id: '4:5', label: '4:5 (Portrait)' },
						{ id: '9:16', label: '9:16 (Vertical)' },
						{ id: '21:9', label: '21:9 (Ultrawide)' },
						{ id: 'custom', label: 'Custom' },
					],
					default: 'cycle',
				},
				{
					id: 'customW',
					type: 'number',
					label: 'Custom width',
					default: 16,
					min: 1,
					max: 8192,
					isVisible: (options) => options.ratio === 'custom',
				},
				{
					id: 'customH',
					type: 'number',
					label: 'Custom height',
					default: 9,
					min: 1,
					max: 8192,
					isVisible: (options) => options.ratio === 'custom',
				},
				{
					id: 'rotation',
					type: 'dropdown',
					label: 'GPU Rotation (TATE / upside-down, upstream of border)',
					choices: [
						{ id: 'keep', label: 'Keep current' },
						{ id: '0', label: '0° (Normal)' },
						{ id: '90', label: '90° CW (TATE CW)' },
						{ id: '180', label: '180° (Upside-down)' },
						{ id: '270', label: '270° (TATE CCW)' },
					],
					default: 'keep',
				},
				{
					id: 'flipH',
					type: 'dropdown',
					label: 'Flip Horizontal',
					choices: [
						{ id: 'keep', label: 'Keep current' },
						{ id: '1', label: 'On (Mirror H)' },
						{ id: '0', label: 'Off' },
					],
					default: 'keep',
				},
				{
					id: 'flipV',
					type: 'dropdown',
					label: 'Flip Vertical',
					choices: [
						{ id: 'keep', label: 'Keep current' },
						{ id: '1', label: 'On (Flip V)' },
						{ id: '0', label: 'Off' },
					],
					default: 'keep',
				},
				{
					id: 'durationMs',
					type: 'number',
					label: 'Transition duration (ms)',
					default: 450,
					min: 0,
					max: 10000,
				},
			],
			callback: async ({ options }) =>
				run(async () => {
					const sourceName = await selectedLayoutSource(self, options)
					if (!sourceName) throw new Error('OBS source name is required')
					const ratio = String(options.ratio || 'cycle')
					const customW = Number(options.customW ?? 16)
					const customH = Number(options.customH ?? 9)
					if (
						ratio === 'custom' &&
						(!Number.isFinite(customW) ||
							!Number.isFinite(customH) ||
							customW < 1 ||
							customW > 8192 ||
							customH < 1 ||
							customH > 8192 ||
							customW / customH < 0.1)
					) {
						throw new Error('Custom width and height must be 1–8192, with width / height at least 0.1')
					}
					const body = {
						sourceName,
						...(ratio === 'cycle' ? { action: 'cycle' } : { action: 'set', ratio }),
						...(ratio === 'custom' ? { customW, customH } : {}),
						...(options.rotation && options.rotation !== 'keep' ? { rotation: Number(options.rotation) } : {}),
						...(options.flipH && options.flipH !== 'keep' ? { flipH: options.flipH === '1' } : {}),
						...(options.flipV && options.flipV !== 'keep' ? { flipV: options.flipV === '1' } : {}),
					}
					if (Number.isFinite(Number(options.durationMs))) {
						body.durationMs = Math.max(0, Number(options.durationMs))
					}
					return self.api.request('/api/obs-layout/aspect', {
						method: 'POST',
						body,
					})
				})(),
		},
		obs_layout_framing_preset_apply: {
			name: 'OBS Layout: Apply framing / crop / TATE preset',
			description:
				'Recall a saved Framing Preset (asymmetric crop, 0°/90°/180°/270° TATE rotation, Flip H/V, aspect ratio, zoom & pan) on its default source or any target OBS source.',
			options: [
				{
					id: 'preset',
					type: 'dropdown',
					label: 'Framing Preset',
					choices: framingPresetChoices(self.state.obsLayout),
					default: framingPresetChoices(self.state.obsLayout)[0].id,
				},
				...layoutSourceOptions(self.state, 'Manual / variable source override (optional; blank = preset default)'),
				{
					id: 'durationMs',
					type: 'number',
					label: 'Override morph duration ms (-1 = preset default)',
					default: -1,
					min: -1,
					max: 3000,
				},
				{
					id: 'replaceCrop',
					type: 'checkbox',
					label: 'Allow replacement of existing native OBS crop',
					default: false,
				},
			],
			callback: async ({ options }) =>
				run(async () => {
					if (!options.preset) throw new Error('Select a saved Framing preset first')
					const sourceOverride = await selectedLayoutSource(self, options)
					const body = {
						id: options.preset,
						...(sourceOverride ? { sourceName: sourceOverride } : {}),
						...(options.replaceCrop === true ? { replaceCrop: true } : {}),
					}
					if (Number.isFinite(Number(options.durationMs)) && Number(options.durationMs) >= 0) {
						body.durationMs = Number(options.durationMs)
					}
					return self.api.request('/api/obs-layout/framing-presets/apply', {
						method: 'POST',
						body,
					})
				})(),
		},
		obs_layout_auto_crop: {
			name: 'OBS Layout: Auto-crop source black bars',
			description:
				'Scan a live OBS frame for asymmetric black bars (e.g. RetroTINK / retro console overscan) and apply via StreamPulse Aspect GPU filter or OBS placement crop.',
			options: [
				...layoutSourceOptions(self.state, 'Manual / variable source override (optional)'),
				{
					id: 'resetFirst',
					type: 'checkbox',
					label: 'Reset existing crop before scanning (use when switching consoles)',
					default: false,
				},
				{
					id: 'threshold',
					type: 'number',
					label: 'Black threshold (1–80)',
					default: 16,
					min: 1,
					max: 80,
				},
				{
					id: 'savePreset',
					type: 'textinput',
					label: 'Also save as preset name (optional)',
					default: '',
					useVariables: true,
				},
			],
			callback: async ({ options }) =>
				run(async () => {
					const sourceName = await selectedLayoutSource(self, options)
					if (!sourceName) throw new Error('OBS source name is required')
					const savePreset = (await self.parseVariablesInString(String(options.savePreset || ''))).trim()
					return self.api.request('/api/obs-layout/auto-crop', {
						method: 'POST',
						body: {
							sourceName,
							resetFirst: Boolean(options.resetFirst),
							threshold: Number(options.threshold) || 16,
							...(savePreset ? { savePreset } : {}),
						},
					})
				})(),
		},
		obs_layout_source_slot_auto_crop: {
			name: 'OBS Layout: Auto-crop source slot',
			description:
				'Scan the live active feed inside a Global Source Slot (including bordered Frame wrappers) for asymmetric black bars and trim inward.',
			options: [
				{
					id: 'slot',
					type: 'dropdown',
					label: 'Source Slot',
					choices: slotOnlyChoices(self.state.obsLayout),
					default: slotOnlyChoices(self.state.obsLayout)[0].id,
				},
				{
					id: 'resetFirst',
					type: 'checkbox',
					label: 'Reset existing crop before scanning (use when switching consoles)',
					default: false,
				},
				{
					id: 'threshold',
					type: 'number',
					label: 'Black threshold (1–80)',
					default: 16,
					min: 1,
					max: 80,
				},
				{
					id: 'savePreset',
					type: 'textinput',
					label: 'Also save as preset name (optional)',
					default: '',
					useVariables: true,
				},
			],
			callback: async ({ options }) =>
				run(async () => {
					if (!options.slot) throw new Error('Select a Source Slot to auto-crop')
					const savePreset = (await self.parseVariablesInString(String(options.savePreset || ''))).trim()
					return self.api.request('/api/obs-layout/auto-crop', {
						method: 'POST',
						body: {
							slotId: options.slot,
							resetFirst: Boolean(options.resetFirst),
							threshold: Number(options.threshold) || 16,
							...(savePreset ? { savePreset } : {}),
						},
					})
				})(),
		},
		obs_layout_crop_reset: {
			name: 'OBS Layout: Reset crop',
			description: 'Reset only the selected GPU edge crop, one OBS placement crop, or one Source Slot input crop.',
			options: [
				{
					id: 'mode',
					type: 'dropdown',
					label: 'Crop type',
					choices: [
						{ id: '', label: '(choose a crop type)' },
						{ id: 'gpu', label: 'GPU edge crop (shared source)' },
						{ id: 'placement', label: 'OBS placement crop (one scene item)' },
						{ id: 'slot', label: 'Source Slot input crop' },
					],
					default: '',
				},
				...layoutSourceOptions(self.state, 'Manual / variable source override (optional)').map((option) => ({
					...option,
					isVisible: (options) => options.mode === 'gpu',
				})),
				{
					id: 'placement',
					type: 'dropdown',
					label: 'Saved scene placement',
					choices: layoutPlacementChoices(self.state),
					default: '',
					isVisible: (options) => options.mode === 'placement',
				},
				...[
					{ id: 'sceneName', label: 'Scene name' },
					{ id: 'containerName', label: 'Group name (optional)' },
					{ id: 'placementSource', label: 'Source name' },
				].map(({ id, label }) => ({
					id,
					type: 'textinput',
					label,
					default: '',
					useVariables: true,
					isVisible: (options) => options.mode === 'placement' && !options.placement,
				})),
				{
					id: 'sceneItemId',
					type: 'number',
					label: 'OBS scene item ID',
					default: -1,
					min: -1,
					isVisible: (options) => options.mode === 'placement' && !options.placement,
				},
				{
					id: 'slotInput',
					type: 'dropdown',
					label: 'Source Slot input',
					choices: slotInputChoices(self.state.obsLayout),
					default: '',
					isVisible: (options) => options.mode === 'slot',
				},
			],
			callback: async ({ options }) =>
				run(async () => {
					const mode = String(options.mode || '')
					let body
					if (mode === 'gpu') {
						const sourceName = await selectedLayoutSource(self, options)
						if (!sourceName) throw new Error('Select an OBS source')
						body = { mode, sourceName }
					} else if (mode === 'slot') {
						if (!options.slotInput) throw new Error('Select a Source Slot input')
						const [slotId, sourceName] = JSON.parse(options.slotInput)
						body = { mode, slotId, sourceName }
					} else if (mode === 'placement') {
						if (options.placement) {
							const [sceneName, containerName, sceneItemId, sourceName] = JSON.parse(options.placement)
							body = { mode, sceneName, containerName, sceneItemId, sourceName }
						} else {
							const sceneName = (await self.parseVariablesInString(String(options.sceneName || ''))).trim()
							const containerName = (await self.parseVariablesInString(String(options.containerName || ''))).trim()
							const sourceName = (await self.parseVariablesInString(String(options.placementSource || ''))).trim()
							const sceneItemId = Number(options.sceneItemId)
							if (!sceneName || !sourceName || !Number.isInteger(sceneItemId) || sceneItemId < 0) {
								throw new Error('Enter the scene, source and exact scene item ID')
							}
							body = { mode, sceneName, containerName: containerName || sceneName, sceneItemId, sourceName }
						}
					} else throw new Error('Choose a crop type')
					return self.api.request('/api/obs-layout/crop/reset', { method: 'POST', body })
				})(),
		},
	}
}

module.exports.profileChoices = profileChoices
module.exports.sourceChoices = sourceChoices
module.exports.layoutSourceChoices = layoutSourceChoices
module.exports.layoutPlacementChoices = layoutPlacementChoices
module.exports.sceneChoices = sceneChoices
module.exports.layoutChoices = layoutChoices
module.exports.sourceSlotChoices = sourceSlotChoices
module.exports.slotSourcePickerOptions = slotSourcePickerOptions
module.exports.resolveSlotSourceSelection = resolveSlotSourceSelection
module.exports.slotOnlyChoices = slotOnlyChoices
module.exports.slotPresetChoices = slotPresetChoices
module.exports.framingPresetChoices = framingPresetChoices
