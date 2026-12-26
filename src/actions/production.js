module.exports = function (self, run) {
	return {
		schedule_metadata_override: {
			name: 'Schedule: Set game or cue metadata',
			description: 'Replace metadata overrides for a game title or one Ontime cue; an empty object clears them.',
			options: [
				{ id: 'scope', type: 'dropdown', label: 'Override scope', choices: [{ id: 'game', label: 'Game title' }, { id: 'cue', label: 'Ontime cue' }], default: 'game' },
				{ id: 'target', type: 'textinput', label: 'Game title or cue ID', default: '', useVariables: true },
				{ id: 'metadata', type: 'textinput', label: 'Complete metadata override (JSON)', default: '{}', useVariables: true },
			],
			callback: async ({ options }) => run(async () => {
				const target = (await self.parseVariablesInString(String(options.target || ''))).trim()
				if (!target) throw new Error('Game title or cue ID is required')
				const metadata = JSON.parse(await self.parseVariablesInString(String(options.metadata || '{}')))
				if (!metadata || typeof metadata !== 'object' || Array.isArray(metadata)) throw new Error('Metadata must be a JSON object')
				const path = options.scope === 'cue'
					? `/api/ontime/overrides/${encodeURIComponent(target)}`
					: '/api/twitch/category-mappings/entry'
				const body = options.scope === 'cue' ? { metadata } : { match: target, matchType: 'exact', metadata }
				return self.api.request(path, { method: 'POST', body })
			})(),
		},
		mark_clip: {
			name: 'Production: Mark clip candidate',
			description: 'Record a timestamped clip candidate marker in the current broadcast session',
			options: [],
			callback: async () => run(() => self.api.markClip('companion-button'))(),
		},
		pin_last_highlight: {
			name: 'Production: Pin last chat message as highlight',
			description: 'Pin the most recent chat message to the stream highlights list and overlay',
			options: [],
			callback: async () => run(() => self.api.pinLastHighlight())(),
		},
		start_session: {
			name: 'Session: Start a new session',
			description: 'Start a new broadcast session for live tracking and credits',
			options: [],
			callback: async () => run(() => self.api.startSession())(),
		},
		end_session: {
			name: 'Session: End and archive session',
			description: 'End the active broadcast session and save it to session archives',
			options: [],
			callback: async () => run(() => self.api.endSession())(),
		},
		reset_session_data: {
			name: 'Session: Reset chat data without archiving',
			description: 'Clears active chat data without saving to session archives',
			options: [],
			callback: async () => run(() => self.api.resetSession())(),
		},
		restart_server: {
			name: 'Server: Restart StreamPulse',
			description: 'Restarts the StreamPulse process; the active session continues',
			options: [],
			callback: async () => {
				try {
					await self.api.restartServer()
				} catch (err) {
					self.log('error', err.message)
				}
			},
		},
		stop_server: {
			name: 'Server: Stop StreamPulse',
			description:
				'Shuts StreamPulse down and archives the current session. Companion cannot start it again; use a shell script for that.',
			options: [],
			callback: async () => {
				try {
					await self.api.stopServer()
				} catch (err) {
					self.log('error', err.message)
				}
			},
		},
	}
}
