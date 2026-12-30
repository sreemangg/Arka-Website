<script lang="ts">
	import { onMount, tick, untrack } from 'svelte';
	import type { ApplicationRole, ApplicationRoleSettings } from '../../server/db';

	interface Props {
		open: boolean;
		serverName: string;
		roleSettings?: ApplicationRoleSettings;
		onClose: () => void;
	}

	let {
		open,
		serverName,
		roleSettings = { developer: false, moderator: true, media: true },
		onClose
	}: Props = $props();

	const ROLE_TITLES: Record<ApplicationRole, readonly string[]> = {
		developer: ['Part 1: Identity & Minecraft', 'Part 2: Development Experience'],
		moderator: [
			'Part 1: Personal Information',
			'Part 2: Moderation',
			'Part 3: Feedback & Suggestions',
			'Part 4: Minecraft Experience',
			'Part 5: Example Cases'
		],
		media: ['Step 1: YouTube Channel Verification', 'Step 2: Creator Questions']
	};

	let selectedRole: ApplicationRole | null = $state(null);

	// Developer-specific fields
	let techStack: string = $state('');
	let experienceYears: string = $state('1-2 years');
	let githubUrl: string = $state('');
	let websiteUrl: string = $state('');
	let pastProjects: string = $state('');

	// Media-specific fields (YouTube-only link verification first)
	let youtubeUrl: string = $state('');
	let verifyingYoutube: boolean = $state(false);
	let youtubeChannelTitle: string = $state('');
	let youtubeNormalizedUrl: string = $state('');
	let youtubeDetectedSubs: number | null = $state(null);
	let youtubeChecks: Array<{ id: string; label: string; met: boolean; detail: string }> = $state([]);
	let youtubeEligible: boolean = $state(false);
	let contentStyle: string = $state("SMP Series & Livestreams");
	let uploadFrequency: string = $state('1 live + 1 long video every day');
	let sampleVideoUrl: string = $state('');

	const activeTitles = $derived(selectedRole ? ROLE_TITLES[selectedRole] : []);

	const DRAFT_STORAGE_KEY = 'arkasmp_mod_application_draft';
	const DRAFT_TTL_MS = 5 * 60 * 1000;

	interface ApplicationDraft {
		savedAt: number;
		selectedRole: ApplicationRole | null;
		currentStep: number;
		discordId: string;
		discordUsername: string;
		is18Plus: string;
		age: string;
		timezone: string;
		languages: string;
		usedBots: string;
		botList: string;
		modDiscordBefore: string;
		modDiscordDetails: string;
		modOutsideDetails: string;
		motivation: string;
		activeTimesUtc: string;
		dailyHours: string;
		willing2fa: string;
		modThoughtProcess: string;
		betterOrWorse: string;
		requestedChanges: string;
		serverStateFeeling: string;
		modStateFeeling: string;
		minecraftIgn: string;
		minecraftHours: string;
		otherGames: string;
		serverOpinion: string;
		caseSpam: string;
		caseDm: string;
		caseEdate: string;
	}

	let submitted: boolean = $state(false);
	let submitting: boolean = $state(false);
	let submitError: string = $state('');
	let currentStep: number = $state(0);
	let modalScrollEl: HTMLDivElement | undefined = $state();

	let discordId: string = $state('');
	let discordUsername: string = $state('');
	let is18Plus: string = $state('Yes');
	let age: string = $state('');
	let timezone: string = $state('');
	let languages: string = $state('');
	let usedBots: string = $state('Yes');
	let botList: string = $state('');

	let modDiscordBefore: string = $state('Yes');
	let modDiscordDetails: string = $state('');
	let modOutsideDetails: string = $state('');
	let motivation: string = $state('');
	let activeTimesUtc: string = $state('');
	let dailyHours: string = $state('2-4 hours');
	let willing2fa: string = $state('Yes');
	let modThoughtProcess: string = $state('');

	let betterOrWorse: string = $state('');
	let requestedChanges: string = $state('');
	let serverStateFeeling: string = $state('');
	let modStateFeeling: string = $state('');

	let minecraftIgn: string = $state('');
	let minecraftHours: string = $state('');
	let otherGames: string = $state('');
	let serverOpinion: string = $state('');

	let caseSpam: string = $state('');
	let caseDm: string = $state('');
	let caseEdate: string = $state('');

	let errors: Record<string, string> = $state({});

	function saveDraft(): void {
		if (typeof window === 'undefined' || submitted) {
			return;
		}
		const draft: ApplicationDraft = {
			savedAt: Date.now(),
			selectedRole,
			currentStep,
			discordId,
			discordUsername,
			is18Plus,
			age,
			timezone,
			languages,
			usedBots,
			botList,
			modDiscordBefore,
			modDiscordDetails,
			modOutsideDetails,
			motivation,
			activeTimesUtc,
			dailyHours,
			willing2fa,
			modThoughtProcess,
			betterOrWorse,
			requestedChanges,
			serverStateFeeling,
			modStateFeeling,
			minecraftIgn,
			minecraftHours,
			otherGames,
			serverOpinion,
			caseSpam,
			caseDm,
			caseEdate
		};
		try {
			window.localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(draft));
		} catch {
			// Ignore storage quota or private-mode errors.
		}
	}

	function clearDraft(): void {
		if (typeof window === 'undefined') {
			return;
		}
		try {
			window.localStorage.removeItem(DRAFT_STORAGE_KEY);
		} catch {
			// Ignore storage errors.
		}
	}

	function readString(obj: Record<string, unknown>, key: string, fallback = ''): string {
		const value = obj[key];
		return typeof value === 'string' ? value : fallback;
	}

	function loadDraft(): boolean {
		if (typeof window === 'undefined') {
			return false;
		}
		try {
			const raw = window.localStorage.getItem(DRAFT_STORAGE_KEY);
			if (!raw) {
				return false;
			}
			const parsed: unknown = JSON.parse(raw);
			if (typeof parsed !== 'object' || parsed === null) {
				clearDraft();
				return false;
			}
			const draft = parsed as Record<string, unknown>;
			if (typeof draft.savedAt !== 'number' || Date.now() - draft.savedAt > DRAFT_TTL_MS) {
				clearDraft();
				return false;
			}
			const rawRole = draft.selectedRole;
			const restoredRole: ApplicationRole | null =
				rawRole === 'developer' || rawRole === 'moderator' || rawRole === 'media'
					? rawRole
					: null;
			selectedRole = restoredRole && roleSettings[restoredRole] ? restoredRole : null;
			const maxSteps = selectedRole ? ROLE_TITLES[selectedRole].length : 1;
			currentStep =
				typeof draft.currentStep === 'number' &&
				draft.currentStep >= 0 &&
				draft.currentStep < maxSteps
					? draft.currentStep
					: 0;
			discordId = readString(draft, 'discordId');
			discordUsername = readString(draft, 'discordUsername');
			is18Plus = readString(draft, 'is18Plus', 'Yes');
			age = readString(draft, 'age');
			timezone = readString(draft, 'timezone');
			languages = readString(draft, 'languages');
			usedBots = readString(draft, 'usedBots', 'Yes');
			botList = readString(draft, 'botList');
			modDiscordBefore = readString(draft, 'modDiscordBefore', 'Yes');
			modDiscordDetails = readString(draft, 'modDiscordDetails');
			modOutsideDetails = readString(draft, 'modOutsideDetails');
			motivation = readString(draft, 'motivation');
			activeTimesUtc = readString(draft, 'activeTimesUtc');
			dailyHours = readString(draft, 'dailyHours', '2-4 hours');
			willing2fa = readString(draft, 'willing2fa', 'Yes');
			modThoughtProcess = readString(draft, 'modThoughtProcess');
			betterOrWorse = readString(draft, 'betterOrWorse');
			requestedChanges = readString(draft, 'requestedChanges');
			serverStateFeeling = readString(draft, 'serverStateFeeling');
			modStateFeeling = readString(draft, 'modStateFeeling');
			minecraftIgn = readString(draft, 'minecraftIgn');
			minecraftHours = readString(draft, 'minecraftHours');
			otherGames = readString(draft, 'otherGames');
			serverOpinion = readString(draft, 'serverOpinion');
			caseSpam = readString(draft, 'caseSpam');
			caseDm = readString(draft, 'caseDm');
			caseEdate = readString(draft, 'caseEdate');
			return true;
		} catch {
			clearDraft();
			return false;
		}
	}

	function resetForm(): void {
		discordId = '';
		discordUsername = '';
		is18Plus = 'Yes';
		age = '';
		timezone = '';
		languages = '';
		usedBots = 'Yes';
		botList = '';

		modDiscordBefore = 'Yes';
		modDiscordDetails = '';
		modOutsideDetails = '';
		motivation = '';
		activeTimesUtc = '';
		dailyHours = '2-4 hours';
		willing2fa = 'Yes';
		modThoughtProcess = '';

		betterOrWorse = '';
		requestedChanges = '';
		serverStateFeeling = '';
		modStateFeeling = '';

		minecraftIgn = '';
		minecraftHours = '';
		otherGames = '';
		serverOpinion = '';

		caseSpam = '';
		caseDm = '';
		caseEdate = '';

		selectedRole = null;
		techStack = '';
		experienceYears = '1-2 years';
		githubUrl = '';
		websiteUrl = '';
		pastProjects = '';

		youtubeUrl = '';
		youtubeChannelTitle = '';
		youtubeNormalizedUrl = '';
		youtubeDetectedSubs = null;
		youtubeChecks = [];
		youtubeEligible = false;
		contentStyle = "SMP Series & Livestreams";
		uploadFrequency = '1 live + 1 long video every day';
		sampleVideoUrl = '';

		errors = {};
		submitError = '';
		currentStep = 0;
		clearDraft();
	}

	async function selectRole(role: ApplicationRole): Promise<void> {
		if (!roleSettings[role]) return;
		selectedRole = role;
		currentStep = 0;
		errors = {};
		submitError = '';
		await tick();
		modalScrollEl?.scrollTo({ top: 0 });
	}

	function isYoutubeUrlClient(raw: string): boolean {
		const trimmed = raw.trim();
		if (!trimmed) return false;
		try {
			const u = new URL(trimmed.startsWith('http') ? trimmed : `https://${trimmed}`);
			const host = u.hostname.toLowerCase().replace(/^www\./, '').replace(/^m\./, '');
			return host === 'youtube.com' && u.pathname.length > 1;
		} catch {
			return false;
		}
	}

	async function verifyYoutubeAndContinue(): Promise<void> {
		const nextErrors: Record<string, string> = {};
		if (!isYoutubeUrlClient(youtubeUrl)) {
			nextErrors.youtubeUrl =
				'Only YouTube channel URLs (e.g. https://youtube.com/@yourchannel) are accepted.';
		}
		errors = nextErrors;
		if (Object.keys(nextErrors).length > 0) return;

		verifyingYoutube = true;
		submitError = '';
		youtubeChecks = [];
		youtubeEligible = false;
		try {
			const res = await fetch('/api/applications/verify-youtube', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({
					youtubeUrl: youtubeUrl.trim()
				})
			});
			const data = (await res.json().catch(() => null)) as Record<string, unknown> | null;
			if (!res.ok) {
				submitError =
					typeof data?.error === 'string' && data.error
						? data.error
						: 'YouTube verification failed.';
				return;
			}
			youtubeChannelTitle = typeof data?.channelTitle === 'string' ? data.channelTitle : '';
			youtubeNormalizedUrl =
				typeof data?.normalizedUrl === 'string' ? data.normalizedUrl : youtubeUrl.trim();
			youtubeDetectedSubs =
				typeof data?.detectedSubscribers === 'number' ? data.detectedSubscribers : null;
			youtubeChecks = Array.isArray(data?.checks)
				? (data.checks as Array<{ id: string; label: string; met: boolean; detail: string }>)
				: [];
			youtubeEligible = data?.eligible === true;

			if (!youtubeEligible) {
				submitError = 'Your channel does not meet all requirements yet. Review the checklist above.';
				return;
			}

			currentStep = 1;
			await tick();
			modalScrollEl?.scrollTo({ top: 0 });
		} catch {
			submitError = 'Network error verifying YouTube channel.';
		} finally {
			verifyingYoutube = false;
		}
	}

	function handleClose(): void {
		saveDraft();
		onClose();
	}

	function handleKeydown(event: KeyboardEvent): void {
		if (event.key === 'Escape' && open) {
			handleClose();
		}
	}

	function validateStep(step: number): boolean {
		const nextErrors: Record<string, string> = {};

		if (selectedRole === 'developer') {
			if (step === 0) {
				if (!/^\d{17,19}$/.test(discordId.trim())) {
					nextErrors.discordId = 'Enter a valid 17–19 digit Discord User ID.';
				}
				if (discordUsername.trim().length < 2) {
					nextErrors.discordUsername = 'Enter your Discord username.';
				}
				const ageNum = Number(age);
				if (!Number.isInteger(ageNum) || ageNum < 13 || ageNum > 99) {
					nextErrors.age = 'Enter a valid age (numbers only).';
				}
				if (timezone.trim().length < 2) {
					nextErrors.timezone = 'Enter your location and time zone.';
				}
				if (languages.trim().length < 2) {
					nextErrors.languages = 'List the languages you are fluent in.';
				}
				if (!/^[a-zA-Z0-9_]{3,16}$/.test(minecraftIgn.trim())) {
					nextErrors.minecraftIgn = 'Enter a valid 3–16 character Minecraft IGN.';
				}
			} else if (step === 1) {
				if (techStack.trim().length < 2) {
					nextErrors.techStack = 'List your programming languages & frameworks.';
				}
				const ghTrim = githubUrl.trim();
				let ghValid = false;
				try {
					const gh = new URL(ghTrim.startsWith('http') ? ghTrim : `https://${ghTrim}`);
					ghValid = gh.hostname.toLowerCase().replace(/^www\./, '') === 'github.com' && gh.pathname.length > 1;
				} catch {
					ghValid = false;
				}
				if (!ghValid) {
					nextErrors.githubUrl = 'Enter a valid GitHub profile URL (e.g. https://github.com/username).';
				}
				const webTrim = websiteUrl.trim();
				let webValid = false;
				try {
					const web = new URL(webTrim.startsWith('http') ? webTrim : `https://${webTrim}`);
					webValid = (web.protocol === 'https:' || web.protocol === 'http:') && web.hostname.includes('.');
				} catch {
					webValid = false;
				}
				if (!webValid) {
					nextErrors.websiteUrl = 'Enter a valid website URL (e.g. https://yoursite.com).';
				}
				if (pastProjects.trim().length < 10) {
					nextErrors.pastProjects = 'Describe plugins, bots, or projects you have built.';
				}
				if (activeTimesUtc.trim().length < 2) {
					nextErrors.activeTimesUtc = 'Enter your active hours in UTC+0.';
				}
				if (motivation.trim().length < 15) {
					nextErrors.motivation = 'Tell us why you want to develop for Arka SMP.';
				}
			}
			errors = nextErrors;
			return Object.keys(nextErrors).length === 0;
		}

		if (selectedRole === 'media') {
			if (step === 1) {
				if (!/^\d{17,19}$/.test(discordId.trim())) {
					nextErrors.discordId = 'Enter a valid 17–19 digit Discord User ID.';
				}
				if (discordUsername.trim().length < 2) {
					nextErrors.discordUsername = 'Enter your Discord username.';
				}
				const ageNum = Number(age);
				if (!Number.isInteger(ageNum) || ageNum < 13 || ageNum > 99) {
					nextErrors.age = 'Enter a valid age (numbers only).';
				}
				if (timezone.trim().length < 2) {
					nextErrors.timezone = 'Enter your location and time zone.';
				}
				if (!/^[a-zA-Z0-9_]{3,16}$/.test(minecraftIgn.trim())) {
					nextErrors.minecraftIgn = 'Enter a valid 3–16 character Minecraft IGN.';
				}
				if (motivation.trim().length < 15) {
					nextErrors.motivation = 'Tell us what content you plan to create on Arka SMP.';
				}
			}
			errors = nextErrors;
			return Object.keys(nextErrors).length === 0;
		}

		if (step === 0) {
			if (!/^\d{17,19}$/.test(discordId.trim())) {
				nextErrors.discordId = 'Enter a valid 17–19 digit Discord User ID.';
			}
			if (discordUsername.trim().length < 2) {
				nextErrors.discordUsername = 'Enter your Discord username.';
			}
			const ageNum = Number(age);
			if (!Number.isInteger(ageNum) || ageNum < 13 || ageNum > 99) {
				nextErrors.age = 'Enter a valid age (numbers only).';
			}
			if (timezone.trim().length < 2) {
				nextErrors.timezone = 'Enter your location and time zone.';
			}
			if (languages.trim().length < 2) {
				nextErrors.languages = 'List the languages you are fluent in.';
			}
			if (usedBots === 'Yes' && botList.trim().length < 2) {
				nextErrors.botList = 'List the Discord bots you have used.';
			}
		} else if (step === 1) {
			if (modDiscordBefore === 'Yes' && modDiscordDetails.trim().length < 5) {
				nextErrors.modDiscordDetails = 'Provide server names and duration.';
			}
			if (motivation.trim().length < 15) {
				nextErrors.motivation = 'Please explain why you want to moderate.';
			}
			if (activeTimesUtc.trim().length < 2) {
				nextErrors.activeTimesUtc = 'Enter your active hours in UTC+0.';
			}
			if (modThoughtProcess.trim().length < 15) {
				nextErrors.modThoughtProcess = 'Explain your moderation approach and handling.';
			}
		} else if (step === 2) {
			if (serverStateFeeling.trim().length < 5) {
				nextErrors.serverStateFeeling = 'Share your thoughts on the server.';
			}
			if (modStateFeeling.trim().length < 5) {
				nextErrors.modStateFeeling = 'Share your thoughts on current moderation.';
			}
		} else if (step === 3) {
			if (!/^[a-zA-Z0-9_]{3,16}$/.test(minecraftIgn.trim())) {
				nextErrors.minecraftIgn = 'Enter a valid 3–16 character Minecraft IGN.';
			}
			if (minecraftHours.trim().length < 1) {
				nextErrors.minecraftHours = 'Enter your approximate hours played.';
			}
			if (serverOpinion.trim().length < 5) {
				nextErrors.serverOpinion = 'Share your honest opinion on the server.';
			}
		} else if (step === 4) {
			if (caseSpam.trim().length < 10) {
				nextErrors.caseSpam = 'Describe the action you would take.';
			}
			if (caseDm.trim().length < 10) {
				nextErrors.caseDm = 'Describe the evidence and action you would take.';
			}
			if (caseEdate.trim().length < 10) {
				nextErrors.caseEdate = 'Describe what you would do.';
			}
		}

		errors = nextErrors;
		return Object.keys(nextErrors).length === 0;
	}

	async function goNext(): Promise<void> {
		if (!selectedRole) return;
		if (selectedRole === 'media' && currentStep === 0) {
			await verifyYoutubeAndContinue();
			return;
		}
		if (!validateStep(currentStep)) {
			return;
		}
		if (currentStep < activeTitles.length - 1) {
			currentStep += 1;
			saveDraft();
			await tick();
			modalScrollEl?.scrollTo({ top: 0 });
		}
	}

	async function goBack(): Promise<void> {
		if (currentStep > 0) {
			errors = {};
			submitError = '';
			currentStep -= 1;
			saveDraft();
			await tick();
			modalScrollEl?.scrollTo({ top: 0 });
		} else if (selectedRole) {
			errors = {};
			submitError = '';
			selectedRole = null;
			await tick();
			modalScrollEl?.scrollTo({ top: 0 });
		}
	}

	async function handleSubmit(event: SubmitEvent): Promise<void> {
		event.preventDefault();
		if (!selectedRole) return;
		if (selectedRole === 'media' && currentStep === 0) {
			await verifyYoutubeAndContinue();
			return;
		}
		if (!validateStep(currentStep)) {
			return;
		}
		if (currentStep < activeTitles.length - 1) {
			void goNext();
			return;
		}
		if (submitting) {
			return;
		}
		submitting = true;
		submitError = '';

		const details: Record<string, unknown> =
			selectedRole === 'developer'
				? {
						techStack: techStack.trim(),
						experienceYears,
						githubUrl: githubUrl.trim(),
						websiteUrl: websiteUrl.trim(),
						pastProjects: pastProjects.trim()
					}
				: selectedRole === 'media'
					? {
							youtubeUrl: youtubeNormalizedUrl || youtubeUrl.trim(),
							channelTitle: youtubeChannelTitle,
							detectedSubscribers: youtubeDetectedSubs,
							contentStyle,
							uploadFrequency,
							sampleVideoUrl: sampleVideoUrl.trim()
						}
					: {};

		try {
			const response = await fetch('/api/applications', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({
					role: selectedRole,
					discordId: discordId.trim(),
					discordUsername: discordUsername.trim(),
					is18Plus: Number(age) >= 18 ? 'Yes' : 'No',
					age: Number(age),
					timezone: timezone.trim(),
					languages: languages.trim(),
					usedBots,
					botList: botList.trim(),
					modDiscordBefore,
					modDiscordDetails: modDiscordDetails.trim(),
					modOutsideDetails: modOutsideDetails.trim(),
					motivation: motivation.trim(),
					activeTimesUtc: activeTimesUtc.trim(),
					dailyHours,
					willing2fa,
					modThoughtProcess: modThoughtProcess.trim(),
					betterOrWorse: betterOrWorse.trim(),
					requestedChanges: requestedChanges.trim(),
					serverStateFeeling: serverStateFeeling.trim(),
					modStateFeeling: modStateFeeling.trim(),
					minecraftIgn: minecraftIgn.trim(),
					minecraftHours: minecraftHours.trim(),
					otherGames: otherGames.trim(),
					serverOpinion: serverOpinion.trim(),
					caseSpam: caseSpam.trim(),
					caseDm: caseDm.trim(),
					caseEdate: caseEdate.trim(),
					details
				})
			});
			if (!response.ok) {
				const errBody: unknown = await response.json().catch(() => null);
				const msg =
					typeof errBody === 'object' &&
					errBody !== null &&
					typeof (errBody as Record<string, unknown>).error === 'string'
						? String((errBody as Record<string, unknown>).error)
						: 'Failed to submit application.';
				submitError = msg;
				return;
			}
			submitted = true;
			clearDraft();
		} catch {
			submitError = 'Network error. Please try again.';
		} finally {
			submitting = false;
		}
	}

	function clearError(key: string): void {
		if (errors[key]) {
			errors[key] = '';
		}
	}

	$effect(() => {
		if (!open) {
			document.body.style.overflow = '';
			return;
		}
		untrack(() => {
			if (submitted) {
				resetForm();
				submitted = false;
			} else {
				loadDraft();
			}
		});
		submitError = '';
		errors = {};
		document.body.style.overflow = 'hidden';
		void tick().then(() => {
			modalScrollEl?.scrollTo({ top: 0 });
		});
	});

	$effect(() => {
		if (!open || submitted) {
			return;
		}
		void [
			selectedRole,
			currentStep,
			discordId,
			discordUsername,
			is18Plus,
			age,
			timezone,
			languages,
			usedBots,
			botList,
			modDiscordBefore,
			modDiscordDetails,
			modOutsideDetails,
			motivation,
			activeTimesUtc,
			dailyHours,
			willing2fa,
			modThoughtProcess,
			betterOrWorse,
			requestedChanges,
			serverStateFeeling,
			modStateFeeling,
			minecraftIgn,
			minecraftHours,
			otherGames,
			serverOpinion,
			caseSpam,
			caseDm,
			caseEdate
		];
		saveDraft();
	});

	onMount(() => {
		loadDraft();
		const handlePageHide = (): void => {
			saveDraft();
		};
		window.addEventListener('pagehide', handlePageHide);
		return () => {
			document.body.style.overflow = '';
			window.removeEventListener('pagehide', handlePageHide);
		};
	});
</script>

<svelte:window onkeydown={handleKeydown} />

{#if open}
	<div
		class="mod-modal-backdrop"
		role="presentation"
		onclick={(e) => {
			if (e.target === e.currentTarget) {
				handleClose();
			}
		}}
	>
		<div
			class="mod-modal"
			role="dialog"
			aria-modal="true"
			aria-labelledby="mod-modal-title"
		>
			<button
				type="button"
				class="featured-server-preview-close"
				onclick={handleClose}
				aria-label="Close server preview"
			>
				×
			</button>

			{#if submitted}
				<div class="mod-submitted">
					<div class="mod-header">
						<h2 id="mod-modal-title">Application Submitted</h2>
						<p>
							Thank you, <strong>{minecraftIgn}</strong>. Your
							<strong>
								{selectedRole === 'developer'
									? 'Developer'
									: selectedRole === 'media'
										? 'Media'
										: 'Moderator'}
							</strong>
							application for <strong>{serverName}</strong> has been recorded. If selected, staff will contact
							<strong>{discordUsername}</strong> via Discord DM.
						</p>
					</div>
					<div class="mod-footer">
						<button type="button" class="btn-join footer-primary" onclick={handleClose}>
							Done
						</button>
					</div>
				</div>
			{:else if !selectedRole}
				<div class="mod-header">
					<h2 id="mod-modal-title">Apply for {serverName}</h2>
					<p class="role-select-sub">Choose the team role you want to apply for.</p>
				</div>

				<div class="mod-scroll role-select-scroll" bind:this={modalScrollEl}>
					<div class="role-cards">
						<button
							type="button"
							class={['role-card', { disabled: !roleSettings.developer }]}
							disabled={!roleSettings.developer}
							onclick={() => void selectRole('developer')}
						>
							<div class="role-card-top">
								<span class="role-card-title">Developer</span>
								<span class={['role-card-badge', { closed: !roleSettings.developer }]}>
									{roleSettings.developer ? 'Open' : 'Closed'}
								</span>
							</div>
							<p class="role-card-desc">
								Plugins, server systems, Discord bots, and web tools for {serverName}.
							</p>
						</button>

						<button
							type="button"
							class={['role-card', { disabled: !roleSettings.moderator }]}
							disabled={!roleSettings.moderator}
							onclick={() => void selectRole('moderator')}
						>
							<div class="role-card-top">
								<span class="role-card-title">Moderator</span>
								<span class={['role-card-badge', { closed: !roleSettings.moderator }]}>
									{roleSettings.moderator ? 'Open' : 'Closed'}
								</span>
							</div>
							<p class="role-card-desc">
								Keep chat safe, handle player reports/tickets, and support the community.
							</p>
						</button>

						<button
							type="button"
							class={['role-card', { disabled: !roleSettings.media }]}
							disabled={!roleSettings.media}
							onclick={() => void selectRole('media')}
						>
							<div class="role-card-top">
								<span class="role-card-title">Media</span>
								<span class={['role-card-badge', { closed: !roleSettings.media }]}>
									{roleSettings.media ? 'Open' : 'Closed'}
								</span>
							</div>
							<p class="role-card-desc">
								YouTube creators making videos, shorts, or livestreams on {serverName}.
							</p>
						</button>
					</div>
				</div>

				<div class="mod-footer">
					<button type="button" class="footer-cancel" onclick={handleClose}>Cancel</button>
				</div>
			{:else}
				<div class="mod-header">
					<h2 id="mod-modal-title">{activeTitles[currentStep]}</h2>
					<div class="step-dots" aria-label="Application progress">
						{#each activeTitles as title, idx}
							<span
								class={['step-bar', { active: idx === currentStep, done: idx < currentStep }]}
								title={title}
							></span>
						{/each}
					</div>
				</div>

				<form class="mod-form" novalidate onsubmit={handleSubmit}>
					<div class="mod-scroll" bind:this={modalScrollEl}>
						{#if selectedRole === 'developer'}
							{#if currentStep === 0}
								<div class="form-grid">
									<label class={['field', { 'has-error': Boolean(errors.discordId) }]}>
										<span class="field-label">Discord User ID (17/18 Digits)</span>
										<input
											type="text"
											inputmode="numeric"
											placeholder="e.g. 123456789012345678"
											bind:value={discordId}
											oninput={() => clearError('discordId')}
										/>
										{#if errors.discordId}
											<span class="field-error">{errors.discordId}</span>
										{/if}
									</label>

									<label class={['field', { 'has-error': Boolean(errors.discordUsername) }]}>
										<span class="field-label">Discord Username</span>
										<input
											type="text"
											placeholder="e.g. username"
											bind:value={discordUsername}
											oninput={() => clearError('discordUsername')}
										/>
										{#if errors.discordUsername}
											<span class="field-error">{errors.discordUsername}</span>
										{/if}
									</label>
								</div>

								<div class="form-grid">
									<label class={['field', { 'has-error': Boolean(errors.age) }]}>
										<span class="field-label">Age</span>
										<input
											type="number"
											min="13"
											max="99"
											placeholder="Numbers only"
											bind:value={age}
											oninput={() => clearError('age')}
										/>
										{#if errors.age}
											<span class="field-error">{errors.age}</span>
										{/if}
									</label>

									<label class={['field', { 'has-error': Boolean(errors.minecraftIgn) }]}>
										<span class="field-label">Minecraft Username (IGN)</span>
										<input
											type="text"
											placeholder="Your IGN"
											bind:value={minecraftIgn}
											oninput={() => clearError('minecraftIgn')}
										/>
										{#if errors.minecraftIgn}
											<span class="field-error">{errors.minecraftIgn}</span>
										{/if}
									</label>
								</div>

								<div class="form-grid">
									<label class={['field', { 'has-error': Boolean(errors.timezone) }]}>
										<span class="field-label">Location &amp; Time Zone</span>
										<input
											type="text"
											placeholder="e.g. India (UTC+5:30)"
											bind:value={timezone}
											oninput={() => clearError('timezone')}
										/>
										{#if errors.timezone}
											<span class="field-error">{errors.timezone}</span>
										{/if}
									</label>

									<label class={['field', { 'has-error': Boolean(errors.languages) }]}>
										<span class="field-label">Spoken Languages</span>
										<input
											type="text"
											placeholder="e.g. English, Hindi"
											bind:value={languages}
											oninput={() => clearError('languages')}
										/>
										{#if errors.languages}
											<span class="field-error">{errors.languages}</span>
										{/if}
									</label>
								</div>
							{:else}
								<div class="form-grid">
									<label class={['field', { 'has-error': Boolean(errors.techStack) }]}>
										<span class="field-label">Languages &amp; Tech Stack</span>
										<input
											type="text"
											placeholder="e.g. Java, Paper/Spigot, Skript, TypeScript"
											bind:value={techStack}
											oninput={() => clearError('techStack')}
										/>
										{#if errors.techStack}
											<span class="field-error">{errors.techStack}</span>
										{/if}
									</label>

									<label class="field">
										<span class="field-label">Years of Development Experience</span>
										<div class="select-wrap">
											<select bind:value={experienceYears}>
												<option value="Less than 1 year">Less than 1 year</option>
												<option value="1-2 years">1-2 years</option>
												<option value="3-4 years">3-4 years</option>
												<option value="5+ years">5+ years</option>
											</select>
											<svg class="select-chevron" viewBox="0 0 20 20" fill="none" aria-hidden="true">
												<path d="m6 8 4 4 4-4" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" />
											</svg>
										</div>
									</label>
								</div>

								<div class="form-grid">
									<label class={['field', { 'has-error': Boolean(errors.githubUrl) }]}>
										<span class="field-label">GitHub URL</span>
										<input
											type="url"
											placeholder="https://github.com/username"
											bind:value={githubUrl}
											oninput={() => clearError('githubUrl')}
										/>
										{#if errors.githubUrl}
											<span class="field-error">{errors.githubUrl}</span>
										{/if}
									</label>

									<label class={['field', { 'has-error': Boolean(errors.websiteUrl) }]}>
										<span class="field-label">Website URL</span>
										<input
											type="url"
											placeholder="https://yoursite.com"
											bind:value={websiteUrl}
											oninput={() => clearError('websiteUrl')}
										/>
										{#if errors.websiteUrl}
											<span class="field-error">{errors.websiteUrl}</span>
										{/if}
									</label>
								</div>

								<label class={['field', { 'has-error': Boolean(errors.pastProjects) }]}>
									<span class="field-label">Previous Plugins, Bots, or Servers Worked On</span>
									<textarea
										rows="3"
										placeholder="Share what you have built or maintained..."
										bind:value={pastProjects}
										oninput={() => clearError('pastProjects')}
									></textarea>
									{#if errors.pastProjects}
										<span class="field-error">{errors.pastProjects}</span>
									{/if}
								</label>

								<div class="form-grid">
									<label class={['field', { 'has-error': Boolean(errors.activeTimesUtc) }]}>
										<span class="field-label">Active Hours (UTC+0)</span>
										<input
											type="text"
											placeholder="e.g. 14:00 - 20:00 UTC"
											bind:value={activeTimesUtc}
											oninput={() => clearError('activeTimesUtc')}
										/>
										{#if errors.activeTimesUtc}
											<span class="field-error">{errors.activeTimesUtc}</span>
										{/if}
									</label>

									<label class="field">
										<span class="field-label">Weekly Availability</span>
										<div class="select-wrap">
											<select bind:value={dailyHours}>
												<option value="1-2 hours/day">1-2 hours/day</option>
												<option value="2-4 hours/day">2-4 hours/day</option>
												<option value="4+ hours/day">4+ hours/day</option>
											</select>
											<svg class="select-chevron" viewBox="0 0 20 20" fill="none" aria-hidden="true">
												<path d="m6 8 4 4 4-4" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" />
											</svg>
										</div>
									</label>
								</div>

								<label class={['field', { 'has-error': Boolean(errors.motivation) }]}>
									<span class="field-label">Why do you want to develop for {serverName}?</span>
									<textarea
										rows="3"
										bind:value={motivation}
										oninput={() => clearError('motivation')}
									></textarea>
									{#if errors.motivation}
										<span class="field-error">{errors.motivation}</span>
									{/if}
								</label>
							{/if}
						{:else if selectedRole === 'media'}
							{#if currentStep === 0}
								<div class="media-req-card">
									<div class="media-req-title">YouTube Channel Verification</div>
									<ul class="media-req-list">
										<li><strong>YouTube Only:</strong> Twitch, TikTok, Kick, and other platforms are not accepted.</li>
										<li><strong>Minimum Long Videos:</strong> At least 3 long-form videos uploaded on your channel.</li>
										<li><strong>Daily Requirement:</strong> At least 1 livestream and 1 long-form video every day.</li>
										<li><strong>One-Time Application:</strong> Each YouTube channel can only apply once.</li>
									</ul>
								</div>

								<label class={['field', { 'has-error': Boolean(errors.youtubeUrl) }]}>
									<span class="field-label">YouTube Channel URL</span>
									<input
										type="url"
										placeholder="https://youtube.com/@yourchannel"
										bind:value={youtubeUrl}
										oninput={() => {
											clearError('youtubeUrl');
											youtubeChecks = [];
											submitError = '';
										}}
									/>
									{#if errors.youtubeUrl}
										<span class="field-error">{errors.youtubeUrl}</span>
									{/if}
								</label>

								{#if youtubeChecks.length > 0}
									<div class="yt-checklist" aria-label="YouTube verification results">
										{#each youtubeChecks as item (item.id)}
											<div class={['yt-check-row', { met: item.met, unmet: !item.met }]}>
												<span class="yt-check-badge">{item.met ? 'Met' : 'Not Met'}</span>
												<div class="yt-check-copy">
													<span class="yt-check-label">{item.label}</span>
													<span class="yt-check-detail">{item.detail}</span>
												</div>
											</div>
										{/each}
									</div>
								{/if}
							{:else}
								<div class="media-verified-banner">
									<span>
										Verified YouTube: <strong>{youtubeChannelTitle || youtubeNormalizedUrl || youtubeUrl}</strong>
									</span>
									<span class="bio-ok">Verified</span>
								</div>

								<div class="form-grid">
									<label class={['field', { 'has-error': Boolean(errors.discordId) }]}>
										<span class="field-label">Discord User ID (17/18 Digits)</span>
										<input
											type="text"
											inputmode="numeric"
											placeholder="e.g. 123456789012345678"
											bind:value={discordId}
											oninput={() => clearError('discordId')}
										/>
										{#if errors.discordId}
											<span class="field-error">{errors.discordId}</span>
										{/if}
									</label>

									<label class={['field', { 'has-error': Boolean(errors.discordUsername) }]}>
										<span class="field-label">Discord Username</span>
										<input
											type="text"
											placeholder="e.g. username"
											bind:value={discordUsername}
											oninput={() => clearError('discordUsername')}
										/>
										{#if errors.discordUsername}
											<span class="field-error">{errors.discordUsername}</span>
										{/if}
									</label>
								</div>

								<div class="form-grid">
									<label class={['field', { 'has-error': Boolean(errors.age) }]}>
										<span class="field-label">Age</span>
										<input
											type="number"
											min="13"
											max="99"
											placeholder="Numbers only"
											bind:value={age}
											oninput={() => clearError('age')}
										/>
										{#if errors.age}
											<span class="field-error">{errors.age}</span>
										{/if}
									</label>

									<label class={['field', { 'has-error': Boolean(errors.minecraftIgn) }]}>
										<span class="field-label">Minecraft Username (IGN)</span>
										<input
											type="text"
											placeholder="Your IGN"
											bind:value={minecraftIgn}
											oninput={() => clearError('minecraftIgn')}
										/>
										{#if errors.minecraftIgn}
											<span class="field-error">{errors.minecraftIgn}</span>
										{/if}
									</label>
								</div>

								<div class="form-grid">
									<label class={['field', { 'has-error': Boolean(errors.timezone) }]}>
										<span class="field-label">Location &amp; Time Zone</span>
										<input
											type="text"
											placeholder="e.g. India (UTC+5:30)"
											bind:value={timezone}
											oninput={() => clearError('timezone')}
										/>
										{#if errors.timezone}
											<span class="field-error">{errors.timezone}</span>
										{/if}
									</label>

									<label class="field">
										<span class="field-label">Content Style</span>
										<div class="select-wrap">
											<select bind:value={contentStyle}>
												<option value="SMP Series & Let's Play">SMP Series &amp; Let's Play</option>
												<option value="PvP & Montage">PvP &amp; Montage</option>
												<option value="YouTube Shorts">YouTube Shorts</option>
												<option value="Livestreams & Events">Livestreams &amp; Events</option>
											</select>
											<svg class="select-chevron" viewBox="0 0 20 20" fill="none" aria-hidden="true">
												<path d="m6 8 4 4 4-4" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" />
											</svg>
										</div>
									</label>
								</div>

								<div class="form-grid">
									<label class="field">
										<span class="field-label">Daily Schedule (1 Live + 1 Long Video)</span>
										<div class="select-wrap">
											<select bind:value={uploadFrequency}>
												<option value="1 live + 1 long video every day">Yes — 1 live + 1 long video every day</option>
												<option value="1 live + 2+ long videos every day">Yes — 1+ live + 2+ long videos every day</option>
											</select>
											<svg class="select-chevron" viewBox="0 0 20 20" fill="none" aria-hidden="true">
												<path d="m6 8 4 4 4-4" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" />
											</svg>
										</div>
									</label>

									<label class="field">
										<span class="field-label">Best Long Video Link (optional)</span>
										<input
											type="url"
											placeholder="https://youtube.com/watch?v=..."
											bind:value={sampleVideoUrl}
										/>
									</label>
								</div>

								<label class={['field', { 'has-error': Boolean(errors.motivation) }]}>
									<span class="field-label">What content do you plan to create on {serverName}?</span>
									<textarea
										rows="3"
										bind:value={motivation}
										oninput={() => clearError('motivation')}
									></textarea>
									{#if errors.motivation}
										<span class="field-error">{errors.motivation}</span>
									{/if}
								</label>
							{/if}
						{:else if currentStep === 0}
							<div class="form-grid">
								<label class={['field', { 'has-error': Boolean(errors.discordId) }]}>
									<span class="field-label">Discord User ID (17/18 Digits)</span>
									<input
										type="text"
										inputmode="numeric"
										placeholder="1305828317412462613"
										bind:value={discordId}
										oninput={() => clearError('discordId')}
									/>
									{#if errors.discordId}
										<span class="field-error">{errors.discordId}</span>
									{/if}
								</label>

								<label class={['field', { 'has-error': Boolean(errors.discordUsername) }]}>
									<span class="field-label">Discord Username</span>
									<input
										type="text"
										placeholder="username"
										bind:value={discordUsername}
										oninput={() => clearError('discordUsername')}
									/>
									{#if errors.discordUsername}
										<span class="field-error">{errors.discordUsername}</span>
									{/if}
								</label>

								<label class="field">
									<span class="field-label">Are you 18+?</span>
									<div class="select-wrap">
										<select bind:value={is18Plus}>
											<option value="Yes">Yes</option>
											<option value="No">No</option>
										</select>
										<svg class="select-chevron" viewBox="0 0 24 24" fill="none" aria-hidden="true">
											<path
												d="m6 9 6 6 6-6"
												stroke="currentColor"
												stroke-width="2"
												stroke-linecap="round"
												stroke-linejoin="round"
											/>
										</svg>
									</div>
								</label>

								<label class={['field', { 'has-error': Boolean(errors.age) }]}>
									<span class="field-label">Age (numbers only)</span>
									<input
										type="text"
										inputmode="numeric"
										maxlength="2"
										placeholder="18"
										bind:value={age}
										oninput={() => clearError('age')}
									/>
									{#if errors.age}
										<span class="field-error">{errors.age}</span>
									{/if}
								</label>
							</div>

							<label class={['field', { 'has-error': Boolean(errors.timezone) }]}>
								<span class="field-label">Location and time zone</span>
								<input
									type="text"
									placeholder="e.g. NA (UTC-8), EU (UTC+1), IST (UTC+5:30)"
									bind:value={timezone}
									oninput={() => clearError('timezone')}
								/>
								{#if errors.timezone}
									<span class="field-error">{errors.timezone}</span>
								{/if}
							</label>

							<label class={['field', { 'has-error': Boolean(errors.languages) }]}>
								<span class="field-label">Which languages are you fluent in?</span>
								<input
									type="text"
									placeholder="English, Spanish, etc."
									bind:value={languages}
									oninput={() => clearError('languages')}
								/>
								{#if errors.languages}
									<span class="field-error">{errors.languages}</span>
								{/if}
							</label>

							<label class="field">
								<span class="field-label">Do you have experience using Discord Bots?</span>
								<div class="select-wrap">
									<select bind:value={usedBots}>
										<option value="Yes">Yes</option>
										<option value="No">No</option>
									</select>
									<svg class="select-chevron" viewBox="0 0 24 24" fill="none" aria-hidden="true">
										<path
											d="m6 9 6 6 6-6"
											stroke="currentColor"
											stroke-width="2"
											stroke-linecap="round"
											stroke-linejoin="round"
										/>
									</svg>
								</div>
							</label>

							{#if usedBots === 'Yes'}
								<label class={['field', { 'has-error': Boolean(errors.botList) }]}>
									<span class="field-label">Which Discord bots have you used?</span>
									<input
										type="text"
										placeholder="Carl-bot, Dyno, Sapphire, ModMail, etc."
										bind:value={botList}
										oninput={() => clearError('botList')}
									/>
									{#if errors.botList}
										<span class="field-error">{errors.botList}</span>
									{/if}
								</label>
							{/if}
						{:else if currentStep === 1}
							<div class="form-grid">
								<label class="field">
									<span class="field-label">Have you moderated on Discord before?</span>
									<div class="select-wrap">
										<select bind:value={modDiscordBefore}>
											<option value="Yes">Yes</option>
											<option value="No">No</option>
										</select>
										<svg class="select-chevron" viewBox="0 0 24 24" fill="none" aria-hidden="true">
											<path
												d="m6 9 6 6 6-6"
												stroke="currentColor"
												stroke-width="2"
												stroke-linecap="round"
												stroke-linejoin="round"
											/>
										</svg>
									</div>
								</label>

								<label class="field">
									<span class="field-label">Willing to enable 2FA on Discord?</span>
									<div class="select-wrap">
										<select bind:value={willing2fa}>
											<option value="Yes">Yes</option>
											<option value="No">No</option>
										</select>
										<svg class="select-chevron" viewBox="0 0 24 24" fill="none" aria-hidden="true">
											<path
												d="m6 9 6 6 6-6"
												stroke="currentColor"
												stroke-width="2"
												stroke-linecap="round"
												stroke-linejoin="round"
											/>
										</svg>
									</div>
								</label>
							</div>

							{#if modDiscordBefore === 'Yes'}
								<label class={['field', { 'has-error': Boolean(errors.modDiscordDetails) }]}>
									<span class="field-label">
										Discord moderation details (servers &amp; duration)
									</span>
									<textarea
										rows="2"
										bind:value={modDiscordDetails}
										oninput={() => clearError('modDiscordDetails')}
									></textarea>
									{#if errors.modDiscordDetails}
										<span class="field-error">{errors.modDiscordDetails}</span>
									{/if}
								</label>
							{/if}

							<label class="field">
								<span class="field-label">
									Other moderation experience outside Discord (Minecraft servers, plugins, etc.)
								</span>
								<textarea rows="2" bind:value={modOutsideDetails}></textarea>
							</label>

							<div class="form-grid">
								<label class={['field', { 'has-error': Boolean(errors.activeTimesUtc) }]}>
									<span class="field-label">Most active times (UTC+0)</span>
									<input
										type="text"
										placeholder="e.g. 14:00 - 21:00 UTC"
										bind:value={activeTimesUtc}
										oninput={() => clearError('activeTimesUtc')}
									/>
									{#if errors.activeTimesUtc}
										<span class="field-error">{errors.activeTimesUtc}</span>
									{/if}
								</label>

								<label class="field">
									<span class="field-label">Average time per day</span>
									<div class="select-wrap">
										<select bind:value={dailyHours}>
											<option value="1-2 hours">1–2 hours</option>
											<option value="2-4 hours">2–4 hours</option>
											<option value="4+ hours">4+ hours</option>
										</select>
										<svg class="select-chevron" viewBox="0 0 24 24" fill="none" aria-hidden="true">
											<path
												d="m6 9 6 6 6-6"
												stroke="currentColor"
												stroke-width="2"
												stroke-linecap="round"
												stroke-linejoin="round"
											/>
										</svg>
									</div>
								</label>
							</div>

							<label class={['field', { 'has-error': Boolean(errors.motivation) }]}>
								<span class="field-label">
									Why do you want to be a moderator for {serverName}?
								</span>
								<textarea
									rows="2"
									bind:value={motivation}
									oninput={() => clearError('motivation')}
								></textarea>
								{#if errors.motivation}
									<span class="field-error">{errors.motivation}</span>
								{/if}
							</label>

							<label class={['field', { 'has-error': Boolean(errors.modThoughtProcess) }]}>
								<span class="field-label">
									Explain your moderation approach (e.g. trolling/insults in chat or offensive reactions)
								</span>
								<textarea
									rows="3"
									bind:value={modThoughtProcess}
									oninput={() => clearError('modThoughtProcess')}
								></textarea>
								{#if errors.modThoughtProcess}
									<span class="field-error">{errors.modThoughtProcess}</span>
								{/if}
							</label>
						{:else if currentStep === 2}
							<label class="field">
								<span class="field-label">
									What do you think our server is doing better or worse than other servers?
								</span>
								<textarea rows="2" bind:value={betterOrWorse}></textarea>
							</label>

							<label class="field">
								<span class="field-label">
									What change(s), if any, would you like to see made?
								</span>
								<textarea rows="2" bind:value={requestedChanges}></textarea>
							</label>

							<label class={['field', { 'has-error': Boolean(errors.serverStateFeeling) }]}>
								<span class="field-label">
									How do you feel about the state of the server right now?
								</span>
								<textarea
									rows="2"
									bind:value={serverStateFeeling}
									oninput={() => clearError('serverStateFeeling')}
								></textarea>
								{#if errors.serverStateFeeling}
									<span class="field-error">{errors.serverStateFeeling}</span>
								{/if}
							</label>

							<label class={['field', { 'has-error': Boolean(errors.modStateFeeling) }]}>
								<span class="field-label">
									How do you feel about the state of moderation presently?
								</span>
								<textarea
									rows="2"
									bind:value={modStateFeeling}
									oninput={() => clearError('modStateFeeling')}
								></textarea>
								{#if errors.modStateFeeling}
									<span class="field-error">{errors.modStateFeeling}</span>
								{/if}
							</label>
						{:else if currentStep === 3}
							<div class="form-grid">
								<label class={['field', { 'has-error': Boolean(errors.minecraftIgn) }]}>
									<span class="field-label">Minecraft Username (IGN)</span>
									<input
										type="text"
										placeholder="Your IGN"
										bind:value={minecraftIgn}
										oninput={() => clearError('minecraftIgn')}
									/>
									{#if errors.minecraftIgn}
										<span class="field-error">{errors.minecraftIgn}</span>
									{/if}
								</label>

								<label class={['field', { 'has-error': Boolean(errors.minecraftHours) }]}>
									<span class="field-label">How many hours have you played?</span>
									<input
										type="text"
										placeholder="e.g. 250 hours"
										bind:value={minecraftHours}
										oninput={() => clearError('minecraftHours')}
									/>
									{#if errors.minecraftHours}
										<span class="field-error">{errors.minecraftHours}</span>
									{/if}
								</label>
							</div>

							<label class="field">
								<span class="field-label">
									What other Minecraft servers or games do you play regularly?
								</span>
								<textarea rows="2" bind:value={otherGames}></textarea>
							</label>

							<label class={['field', { 'has-error': Boolean(errors.serverOpinion) }]}>
								<span class="field-label">
									What is your overall opinion on {serverName}? Be honest!
								</span>
								<textarea
									rows="3"
									bind:value={serverOpinion}
									oninput={() => clearError('serverOpinion')}
								></textarea>
								{#if errors.serverOpinion}
									<span class="field-error">{errors.serverOpinion}</span>
								{/if}
							</label>
						{:else}
							<label class={['field', { 'has-error': Boolean(errors.caseSpam) }]}>
								<span class="field-label">
									Case 1: A player sends the same message repeatedly in chat and has a prior warning from 1 week ago. What action do you take?
								</span>
								<textarea
									rows="3"
									bind:value={caseSpam}
									oninput={() => clearError('caseSpam')}
								></textarea>
								{#if errors.caseSpam}
									<span class="field-error">{errors.caseSpam}</span>
								{/if}
							</label>

							<label class={['field', { 'has-error': Boolean(errors.caseDm) }]}>
								<span class="field-label">
									Case 2: A player reports via ticket/Modmail that another member sent them inappropriate DMs. What evidence do you ask for and what action do you take?
								</span>
								<textarea
									rows="3"
									bind:value={caseDm}
									oninput={() => clearError('caseDm')}
								></textarea>
								{#if errors.caseDm}
									<span class="field-error">{errors.caseDm}</span>
								{/if}
							</label>

							<label class={['field', { 'has-error': Boolean(errors.caseEdate) }]}>
								<span class="field-label">
									Case 3: You notice someone posted "looking for a female gamer 18+ to e-date and have fun times". What do you do?
								</span>
								<textarea
									rows="3"
									bind:value={caseEdate}
									oninput={() => clearError('caseEdate')}
								></textarea>
								{#if errors.caseEdate}
									<span class="field-error">{errors.caseEdate}</span>
								{/if}
							</label>
						{/if}
						{#if submitError}
							<p class="field-error">{submitError}</p>
						{/if}
					</div>

					<div class="mod-footer">
						<button type="button" class="footer-cancel" onclick={goBack}>
							{currentStep > 0 ? 'Back' : 'Change role'}
						</button>

						{#if selectedRole === 'media' && currentStep === 0}
							<button
								type="button"
								class="btn-join footer-primary"
								disabled={verifyingYoutube}
								onclick={() => void verifyYoutubeAndContinue()}
							>
								{verifyingYoutube ? 'Verifying...' : 'Verify & Continue'}
							</button>
						{:else if currentStep < activeTitles.length - 1}
							<button type="button" class="btn-join footer-primary" onclick={goNext}>
								Next
							</button>
						{:else}
							<button
								type="submit"
								class="btn-join footer-primary"
								disabled={submitting}
							>
								{submitting ? 'Submitting...' : 'Submit'}
							</button>
						{/if}
					</div>
				</form>
			{/if}
		</div>
	</div>
{/if}

<style>
	.mod-modal-backdrop {
		position: fixed;
		inset: 0;
		z-index: 50;
		display: flex;
		align-items: center;
		justify-content: center;
		padding: 1rem;
		background-color: rgba(0, 0, 0, 0.7);
		backdrop-filter: blur(14px);
		-webkit-backdrop-filter: blur(14px);
	}

	.mod-modal {
		position: relative;
		width: 100%;
		max-width: 34rem;
		max-height: calc(100dvh - 2rem);
		display: flex;
		flex-direction: column;
		overflow: hidden;
		border-radius: 1rem;
		border: 1px solid rgba(255, 255, 255, 0.08);
		background-color: #141418;
		box-shadow: 0 24px 64px rgba(0, 0, 0, 0.75);
	}

	.featured-server-preview-close {
		position: absolute;
		top: 0.75rem;
		right: 0.75rem;
		z-index: 2;
		display: inline-flex;
		align-items: center;
		justify-content: center;
		width: 1.75rem;
		height: 1.75rem;
		padding: 0;
		color: #ffffff;
		font-size: 1.125rem;
		line-height: 1;
		cursor: pointer;
		border: 0;
		border-radius: 0.5rem;
		background: rgba(0, 0, 0, 0.45);
		transition: background-color 0.15s ease;
	}

	.featured-server-preview-close:hover {
		background: rgba(255, 255, 255, 0.12);
	}

	.mod-header {
		padding: 1.25rem 2.75rem 1rem 1.25rem;
		border-bottom: 1px solid rgba(255, 255, 255, 0.06);
	}

	.mod-header h2 {
		margin: 0;
		font-size: 1.125rem;
		font-weight: 600;
		color: #f2f3f5;
	}

	.mod-header p {
		margin: 0.35rem 0 0;
		font-size: 0.875rem;
		line-height: 1.45;
		color: #b5bac1;
	}

	.step-dots {
		margin-top: 0.75rem;
		display: grid;
		grid-template-columns: repeat(5, minmax(0, 1fr));
		gap: 0.35rem;
	}

	.step-bar {
		height: 0.2rem;
		border-radius: 999px;
		background-color: rgba(255, 255, 255, 0.1);
		transition: background-color 0.2s ease;
	}

	.step-bar.done {
		background-color: rgba(35, 165, 90, 0.55);
	}

	.step-bar.active {
		background-color: #23a55a;
	}

	.mod-form {
		display: flex;
		flex-direction: column;
		min-height: 0;
		flex: 1;
	}

	.mod-scroll {
		flex: 1;
		min-height: 0;
		overflow-y: auto;
		padding: 1.125rem 1.25rem;
		display: flex;
		flex-direction: column;
		gap: 1rem;
		scrollbar-width: none;
		-ms-overflow-style: none;
	}

	.mod-scroll::-webkit-scrollbar {
		width: 0;
		height: 0;
		background: transparent;
	}

	.form-grid {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 0.875rem;
	}

	.field {
		display: flex;
		flex-direction: column;
		gap: 0.4rem;
	}

	.field-label {
		font-size: 0.8125rem;
		font-weight: 600;
		line-height: 1.35;
		color: #dbdee1;
	}

	.field.has-error .field-label {
		color: #fa777c;
	}

	.field input,
	.field select,
	.field textarea {
		width: 100%;
		border: 1px solid rgba(255, 255, 255, 0.08);
		border-radius: 0.5rem;
		background-color: #0c0c0e;
		color: #f2f3f5;
		font-family: inherit;
		font-size: 0.9375rem;
		font-weight: 500;
		line-height: 1.45;
		padding: 0.6rem 0.8rem;
		outline: none;
		resize: vertical;
		transition: border-color 0.15s ease;
	}

	.field input[type='number'] {
		appearance: textfield;
		-moz-appearance: textfield;
	}

	.field input[type='number']::-webkit-inner-spin-button,
	.field input[type='number']::-webkit-outer-spin-button {
		-webkit-appearance: none;
		margin: 0;
	}

	.field input::placeholder,
	.field textarea::placeholder {
		color: #6d717a;
	}

	.field input:focus,
	.field select:focus,
	.field textarea:focus {
		border-color: rgba(255, 255, 255, 0.28);
	}

	.field.has-error input,
	.field.has-error textarea {
		border-color: #f23f42;
	}

	.field-error {
		font-size: 0.8125rem;
		font-weight: 600;
		color: #fa777c;
	}

	.select-wrap {
		position: relative;
	}

	.select-wrap select {
		appearance: none;
		padding-right: 2.25rem;
		cursor: pointer;
	}

	.select-chevron {
		position: absolute;
		right: 0.7rem;
		top: 50%;
		width: 1rem;
		height: 1rem;
		transform: translateY(-50%);
		color: #b5bac1;
		pointer-events: none;
	}

	.mod-footer {
		display: flex;
		align-items: center;
		justify-content: flex-end;
		gap: 0.75rem;
		padding: 0.875rem 1.25rem;
		background-color: #141418;
		border-top: 1px solid rgba(255, 255, 255, 0.06);
	}

	.footer-cancel {
		border: 0;
		background: transparent;
		color: #f2f3f5;
		font-family: inherit;
		font-size: 0.875rem;
		font-weight: 600;
		padding: 0.5rem 0.875rem;
		cursor: pointer;
	}

	.footer-cancel:hover {
		text-decoration: underline;
	}

	.btn-join {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		height: 2.375rem;
		padding: 0 1.125rem;
		border-radius: 0.7rem;
		border: 0.0625rem solid transparent;
		background-color: #23a55a;
		color: #ffffff;
		font-family: inherit;
		font-size: 0.875rem;
		font-weight: 600;
		line-height: 1.25rem;
		letter-spacing: normal;
		white-space: nowrap;
		cursor: pointer;
		transition: background-color 0.15s ease, box-shadow 0.15s ease, opacity 0.15s ease;
	}

	.btn-join:hover {
		background-color: #1a7d44;
	}

	.btn-join:focus-visible {
		outline: 2px solid #23a55a;
		outline-offset: 2px;
	}

	.footer-primary {
		width: auto;
		min-width: 6rem;
	}

	.mod-submitted .mod-header {
		border-bottom: 0;
		padding-bottom: 1.25rem;
	}

	.role-select-sub {
		margin: 0.35rem 0 0;
		font-size: 0.875rem;
		color: #949ba4;
	}

	.role-select-scroll {
		padding: 1rem 1.25rem 1.25rem;
	}

	.role-cards {
		display: grid;
		gap: 0.75rem;
	}

	.role-card {
		width: 100%;
		text-align: left;
		padding: 0.95rem 1rem;
		border-radius: 0.85rem;
		border: 1px solid rgba(255, 255, 255, 0.1);
		background-color: #16161b;
		color: #f2f3f5;
		font-family: inherit;
		cursor: pointer;
		transition: border-color 0.15s ease, background-color 0.15s ease;
	}

	.role-card:hover:not(:disabled) {
		border-color: #5865f2;
		background-color: #1c1d26;
	}

	.role-card.disabled {
		opacity: 0.5;
		cursor: not-allowed;
	}

	.role-card-top {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 0.5rem;
		margin-bottom: 0.3rem;
	}

	.role-card-title {
		font-size: 1rem;
		font-weight: 700;
		color: #f2f3f5;
	}

	.role-card-badge {
		font-size: 0.75rem;
		font-weight: 700;
		padding: 0.18rem 0.55rem;
		border-radius: 0.4rem;
		background: rgba(35, 165, 90, 0.18);
		color: #7ee3a8;
	}

	.role-card-badge.closed {
		background: rgba(216, 58, 66, 0.18);
		color: #fa777c;
	}

	.role-card-desc {
		margin: 0;
		font-size: 0.875rem;
		font-weight: 500;
		line-height: 1.4;
		color: #b5bac1;
	}

	.media-req-card {
		padding: 0.9rem 1rem;
		border-radius: 0.75rem;
		background-color: #18181f;
		border: 1px solid rgba(255, 255, 255, 0.08);
	}

	.media-req-title {
		font-size: 0.9375rem;
		font-weight: 700;
		color: #f2f3f5;
		margin-bottom: 0.45rem;
	}

	.media-req-list {
		margin: 0;
		padding-left: 1.1rem;
		display: grid;
		gap: 0.3rem;
		font-size: 0.875rem;
		font-weight: 500;
		color: #dbdee1;
	}

	.media-verified-banner {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 0.5rem;
		flex-wrap: wrap;
		padding: 0.65rem 0.85rem;
		border-radius: 0.65rem;
		background: rgba(35, 165, 90, 0.14);
		border: 1px solid rgba(35, 165, 90, 0.35);
		font-size: 0.8rem;
		color: #dbdee1;
	}

	.yt-checklist {
		display: grid;
		gap: 0.5rem;
	}

	.yt-check-row {
		display: flex;
		align-items: flex-start;
		gap: 0.65rem;
		padding: 0.65rem 0.8rem;
		border-radius: 0.65rem;
		border: 1px solid rgba(255, 255, 255, 0.08);
		background-color: #16161b;
	}

	.yt-check-row.met {
		border-color: rgba(35, 165, 90, 0.35);
		background-color: rgba(35, 165, 90, 0.08);
	}

	.yt-check-row.unmet {
		border-color: rgba(216, 58, 66, 0.4);
		background-color: rgba(216, 58, 66, 0.1);
	}

	.yt-check-badge {
		flex-shrink: 0;
		font-size: 0.7rem;
		font-weight: 700;
		text-transform: uppercase;
		padding: 0.15rem 0.45rem;
		border-radius: 0.35rem;
		margin-top: 0.1rem;
	}

	.yt-check-row.met .yt-check-badge {
		background-color: rgba(35, 165, 90, 0.25);
		color: #7ee3a8;
	}

	.yt-check-row.unmet .yt-check-badge {
		background-color: rgba(216, 58, 66, 0.25);
		color: #fa777c;
	}

	.yt-check-copy {
		display: flex;
		flex-direction: column;
		gap: 0.125rem;
		min-width: 0;
	}

	.yt-check-label {
		font-size: 0.875rem;
		font-weight: 600;
		color: #f2f3f5;
	}

	.yt-check-detail {
		font-size: 0.8125rem;
		font-weight: 500;
		color: #dbdee1;
	}

	.bio-ok {
		font-size: 0.7rem;
		font-weight: 600;
		padding: 0.15rem 0.45rem;
		border-radius: 0.35rem;
		background: #23a55a;
		color: #ffffff;
	}

	@media (max-width: 639px) {
		.form-grid {
			grid-template-columns: 1fr;
		}
	}
</style>
