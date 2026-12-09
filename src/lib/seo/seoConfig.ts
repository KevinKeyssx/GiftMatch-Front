export interface WorkspaceSeoState {
	readonly sessionTitle  : string | null;
	readonly isPrivateView : boolean;
}

export interface FaqEntry {
	readonly question : string;
	readonly answer   : string;
}

export interface SeoConfig {
	readonly siteName    : string;
	readonly title       : string;
	readonly description : string;
	readonly keywords    : string;
	readonly locale      : string;
	readonly ogImageAlt  : string;
	readonly faqItems    : readonly FaqEntry[];
}

export const SEO_CONFIG: SeoConfig = {
	siteName    : 'GiftMatch',
	title       : 'GiftMatch — Organiza tu Amigo Secreto Online Gratis y Sin Registro',
	description : 'Organiza intercambios de amigos secretos en GiftMatch con sorteo aleatorio privado, exclusiones personalizadas, listas de deseos y recordatorios automáticos.',
	keywords    : 'amigo secreto, intercambio de regalos, sorteo amigo secreto online, secret santa, lista de deseos, regalo invisible, GiftMatch',
	locale      : 'es_ES',
	ogImageAlt  : 'Sobre lacrado carmesí y dorado de GiftMatch para intercambios de amigos secretos',
	faqItems    : [
		{
			question : '¿Los invitados necesitan crear cuenta para participar en el amigo secreto?',
			answer   : 'No. Quien organiza inicia sesión con Google para crear la sala y comparte un código de 6 caracteres o enlace directo. Los invitados entran sin contraseña, cargan su lista de deseos y revelan su sobre lacrado.',
		},
		{
			question : '¿Cómo evita el sorteo que dos personas se regalen mutuamente o rompan exclusiones?',
			answer   : 'El motor de sorteo de GiftMatch genera emparejamientos aleatorios garantizando un ciclo sin asignaciones mutuas de 2 personas y respetando todas las reglas de exclusión configuradas por el organizador.',
		},
		{
			question : '¿Puedo agregar participantes aunque no tenga su correo electrónico?',
			answer   : 'Sí. Si agregas a un participante sin correo electrónico, GiftMatch genera automáticamente un PIN numérico de 4 dígitos para que pueda reclamar su perfil en la sala y recibir su asignación secreta.',
		},
		{
			question : '¿Qué pueden incluir los participantes en su lista de deseos?',
			answer   : 'Cada participante puede escribir sugerencias de regalo, agregar fotos, presupuesto referencial, enlaces directos de compra y una lista de malas ideas o cosas que prefiere evitar.',
		},
	],
};

export function resolveSiteOrigin( requestOrigin?: string, configuredPublicUrl?: string ): string {
	const raw = ( configuredPublicUrl ?? '' ).trim();
	if ( raw && !raw.includes( 'MY_APP_URL' ) ) {
		const normalized = raw.startsWith( 'http' ) ? raw : `https://${raw}`;
		return normalized.replace( /\/+$/, '' );
	}
	if ( requestOrigin ) {
		return requestOrigin.replace( /\/+$/, '' );
	}
	return 'https://giftmatch.app';
}

export function buildStructuredDataJson( siteOrigin: string ): string {
	const cleanOrigin = siteOrigin.replace( /\/+$/, '' );
	const ogImageUrl = `${cleanOrigin}/og-image.png`;

	const graph = {
		'@context' : 'https://schema.org',
		'@graph'   : [
			{
				'@type'               : 'WebApplication',
				'@id'                 : `${cleanOrigin}/#webapp`,
				name                  : SEO_CONFIG.siteName,
				alternateName         : 'GiftMatch — Intercambio de Amigos Secretos',
				url                   : `${cleanOrigin}/`,
				description           : SEO_CONFIG.description,
				applicationCategory   : 'LifestyleApplication',
				operatingSystem       : 'Web',
				browserRequirements   : 'Requires JavaScript',
				inLanguage            : 'es',
				image                 : ogImageUrl,
				screenshot            : ogImageUrl,
				offers                : {
					'@type'       : 'Offer',
					price         : '0',
					priceCurrency : 'USD',
				},
				featureList           : [
					'Sorteo aleatorio privado sin ciclos mutuos de 2 personas',
					'Reglas personalizadas de exclusión mutua o unidireccional',
					'Acceso de invitados sin registro con código de sala o PIN de 4 dígitos',
					'Listas de deseos con fotos, enlaces de compra y cosas a evitar',
					'Recordatorios por correo y exportación a Google Calendar o archivo .ics',
				],
			},
			{
				'@type'    : 'FAQPage',
				'@id'      : `${cleanOrigin}/#faq`,
				inLanguage : 'es',
				mainEntity : SEO_CONFIG.faqItems.map( ( item ) => ({
					'@type'        : 'Question',
					name           : item.question,
					acceptedAnswer : {
						'@type' : 'Answer',
						text    : item.answer,
					},
				}) ),
			},
		],
	};

	return JSON.stringify( graph ).replace( /</g, '\\u003c' );
}
