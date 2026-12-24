const { GREEN, RED, BLUE, WHITE, DARK_GRAY } = require('./colors')

module.exports = function () {
	const presets = {}

	for (const [id, name, text, action, color] of [
		['next_slide', 'Next Slide', 'NEXT SLIDE\\n$(streampulse:credit_suite_next_cue_name)', 'next', GREEN],
		['previous_slide', 'Previous Slide', 'PREVIOUS\\nSLIDE', 'previous', DARK_GRAY],
		['next_build', 'Next Build', 'NEXT BUILD\\n$(streampulse:credit_suite_remaining_builds) LEFT', 'builds/next', BLUE],
		['previous_build', 'Previous Build', 'PREVIOUS\\nBUILD', 'builds/previous', DARK_GRAY],
		['take', 'Take Current or First Slide', 'TAKE\\nSLIDE', 'take', GREEN],
		['update', 'Update Live Cue', 'UPDATE\\nLIVE CUE', 'update', BLUE],
		['restart_slide', 'Restart Slide', 'RESTART\\nSLIDE', 'restart', BLUE],
		['clear', 'Clear Presentation', 'CLEAR\\nPRESENTATION', 'clear', RED],
		['pause', 'Pause Presentation', 'PAUSE\\nPRESENTATION', 'pause', DARK_GRAY],
		['resume', 'Resume Presentation', 'RESUME\\nPRESENTATION', 'resume', GREEN],
		['record_start', 'Start Rehearsal', 'START\\nREHEARSAL', 'record-start', RED],
		['record_stop', 'Stop Rehearsal', 'STOP\\nREHEARSAL', 'record-stop', DARK_GRAY],
	]) {
		presets[`credit_suite_presentation_${id}`] = {
			type: 'button',
			category: 'Credit Suite',
			name: `Presentation: ${name}`,
			style: { text, size: '14', color: WHITE, bgcolor: color },
			steps: [{ down: [{ actionId: 'credit_suite_cue_control', options: { action, project: '' } }], up: [] }],
			feedbacks: [],
		}
	}
	presets.credit_suite_presentation_status = {
		type: 'button',
		category: 'Credit Suite',
		name: 'Presentation: Live Slide Status',
		style: {
			text: '$(streampulse:credit_suite_cue_name)\\n$(streampulse:credit_suite_phase)\\n$(streampulse:credit_suite_remaining)',
			size: '12',
			color: WHITE,
			bgcolor: DARK_GRAY,
		},
		steps: [],
		feedbacks: [{ feedbackId: 'credit_suite_cue_recording', options: {}, style: { bgcolor: RED } }],
	}

	presets['credit_suite_toggle'] = {
		type: 'button',
		category: 'Credit Suite',
		name: 'Play / Pause Credits',
		style: {
			text: 'CREDITS\\nPLAY\\n$(streampulse:credit_suite_time)/$(streampulse:credit_suite_duration)',
			size: '12',
			color: WHITE,
			bgcolor: DARK_GRAY,
		},
		steps: [
			{
				down: [{ actionId: 'credit_suite_transport', options: { action: 'toggle', project: '' } }],
				up: [],
			},
		],
		feedbacks: [
			{
				feedbackId: 'credit_suite_playing',
				options: {},
				style: {
					text: 'ROLLING\\n$(streampulse:credit_suite_time)\\n-$(streampulse:credit_suite_remaining)',
					bgcolor: GREEN,
					color: WHITE,
					size: '12',
				},
			},
		],
	}

	presets['credit_suite_restart'] = {
		type: 'button',
		category: 'Credit Suite',
		name: 'Restart Credits from Top',
		style: {
			text: 'CREDITS\\nRESTART\\n$(streampulse:credit_suite_speed)',
			size: '12',
			color: WHITE,
			bgcolor: BLUE,
		},
		steps: [
			{
				down: [{ actionId: 'credit_suite_transport', options: { action: 'restart', project: '' } }],
				up: [],
			},
		],
		feedbacks: [],
	}

	presets['credit_suite_stop'] = {
		type: 'button',
		category: 'Credit Suite',
		name: 'Stop & Reset Credits',
		style: {
			text: 'CREDITS\\nSTOP',
			size: '14',
			color: WHITE,
			bgcolor: RED,
		},
		steps: [
			{
				down: [{ actionId: 'credit_suite_transport', options: { action: 'stop', project: '' } }],
				up: [],
			},
		],
		feedbacks: [],
	}

	presets['credit_suite_speed_1x'] = {
		type: 'button',
		category: 'Credit Suite',
		name: 'Credits Speed 1.0x',
		style: {
			text: 'CREDITS\\nSPEED\\n1.0x',
			size: '14',
			color: WHITE,
			bgcolor: DARK_GRAY,
		},
		steps: [
			{
				down: [{ actionId: 'credit_suite_speed', options: { rate: '1', project: '' } }],
				up: [],
			},
		],
		feedbacks: [],
	}

	presets['credit_suite_speed_15x'] = {
		type: 'button',
		category: 'Credit Suite',
		name: 'Credits Speed 1.5x',
		style: {
			text: 'CREDITS\\nSPEED\\n1.5x',
			size: '14',
			color: WHITE,
			bgcolor: DARK_GRAY,
		},
		steps: [
			{
				down: [{ actionId: 'credit_suite_speed', options: { rate: '1.5', project: '' } }],
				up: [],
			},
		],
		feedbacks: [],
	}

	return presets
}
