export type DocNavItem = {
	href: string
	labelKey: string
}

export type DocNavGroup = {
	groupKey: string
	items: DocNavItem[]
}

export const DOC_NAV: DocNavGroup[] = [
	{
		groupKey: 'gettingStarted',
		items: [
			{ href: '/docs', labelKey: 'docsNav.intro' },
			{ href: '/docs/getting-started', labelKey: 'docsNav.gettingStarted' },
		],
	},
	{
		groupKey: 'guide',
		items: [
			{ href: '/docs/library', labelKey: 'docsNav.library' },
			{ href: '/docs/player', labelKey: 'docsNav.player' },
			{ href: '/docs/lyrics', labelKey: 'docsNav.lyrics' },
			{ href: '/docs/karaoke', labelKey: 'docsNav.karaoke' },
			{ href: '/docs/recording-studio', labelKey: 'docsNav.recordingStudio' },
			{ href: '/docs/ai', labelKey: 'docsNav.ai' },
			{ href: '/docs/metadata', labelKey: 'docsNav.metadata' },
			{ href: '/docs/discovery', labelKey: 'docsNav.discovery' },
			{ href: '/docs/settings', labelKey: 'docsNav.settings' },
			{ href: '/docs/plus', labelKey: 'docsNav.plus' },
		],
	},
	{
		groupKey: 'principles',
		items: [
			{ href: '/docs/metadata-scraping', labelKey: 'docsNav.metadataScraping' },
			{ href: '/docs/vocal-separation', labelKey: 'docsNav.vocalSeparation' },
			{ href: '/docs/lyrics-timing', labelKey: 'docsNav.lyricsTiming' },
		],
	},
]

export const DOC_NAV_FLAT: DocNavItem[] = DOC_NAV.flatMap((g) => g.items)

export function findDocMeta(href: string) {
	const flat = DOC_NAV_FLAT
	const idx = flat.findIndex((i) => i.href === href)
	return {
		prev: idx > 0 ? flat[idx - 1] : undefined,
		next: idx >= 0 && idx < flat.length - 1 ? flat[idx + 1] : undefined,
		current: idx >= 0 ? flat[idx] : undefined,
	}
}

/** `usePathname()` keeps the trailing slash (`trailingSlash: true`); nav hrefs don't. */
export function docPath(pathname: string) {
	return pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname
}
