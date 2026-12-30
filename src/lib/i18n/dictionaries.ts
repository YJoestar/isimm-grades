export type Locale = 'en' | 'fr';
export type Theme = 'light' | 'dark';

const en = {
  brand: {
    name: 'M-ARK',
    descriptor: 'ISIMM Results',
    markLabel: 'M-ARK monogram',
    homeLink: 'M-ARK — ISIMM Results, home',
    independenceShort: 'Independent student project · Not an official ISIMM service',
    independenceFooter:
      'Independent student project — not an official ISIMM or University of Monastir service. The original Google Drive PDF remains the source of truth.',
    provisional:
      'M-ARK is a provisional working name, not trademark-cleared and not endorsed by ISIMM.',
  },
  nav: {
    skipToContent: 'Skip to content',
    archive: 'Archive',
    account: 'Account',
    signIn: 'Sign in',
    language: 'Language',
    theme: 'Theme',
    switchToDark: 'Switch to dark theme',
    switchToLight: 'Switch to light theme',
    main: 'Main navigation',
    footer: 'Project information',
  },
  home: {
    headline: 'Find the published result. Open its source.',
    intro:
      'A source-traceable index of ISIMM grade-sheet PDFs published in one Google Drive folder. Search the archive, then check the original document and page yourself.',
    searchLabel: 'Search published documents',
    searchPlaceholder: 'Subject, programme, assessment or document name',
    searchAction: 'Search archive',
    browseHeading: 'Browse by programme family',
    browseIntro: 'Four programme families represented in the source archive.',
    programme: {
      preparatory: 'Preparatory Cycle',
      licence: 'Licence',
      engineering: 'Engineering Cycle',
      master: 'Master',
    },
    programmeFallback: 'Other / not stated in source',
    sourceHeading: 'Where the data comes from',
    sourceBody:
      'One public Google Drive folder is the only source. Documents are indexed with their filename, version and page references. Original notation is preserved: ABS, blank cells and dashes are never treated as zero.',
    limitsHeading: 'What this tool cannot tell you',
    limitsBody:
      'No averages, coefficients, credits, pass/fail decisions, rankings or predictions are calculated. Account name selection is a self-claimed, unverified association — not proof of student identity.',
    sampleBadge: 'Synthetic sample archive',
    sampleNote:
      'This build runs on fabricated sample records only. No real student names, marks or personal data are present.',
  },
  archive: {
    title: 'Archive search',
    intro: 'Filter indexed document metadata. Source values are shown as published.',
    searchLabel: 'Search documents',
    searchPlaceholder: 'Subject, filename, assessment, programme or teacher',
    submit: 'Apply filters',
    reset: 'Clear filters',
    filtersHeading: 'Filters',
    openFilters: 'Open filters',
    closeFilters: 'Close filters',
    programmeLabel: 'Programme family',
    levelLabel: 'Level',
    statusLabel: 'Index status',
    all: 'All',
    status: {
      active: 'Indexed',
      review_required: 'Review required',
      inaccessible: 'Source inaccessible',
      removed: 'Removed from source',
      unsupported: 'Unsupported file type',
    },
    resultsHeading: 'Documents',
    resultCount: '{count} document shown',
    resultCountPlural: '{count} documents shown',
    colDocument: 'Document',
    colContext: 'Academic context',
    colMetadata: 'Source metadata',
    colStatus: 'Status',
    colAction: 'Source',
    inspect: 'Inspect record',
    openDrive: 'Open original in Google Drive',
    noLiveLink: 'Original link unavailable (synthetic sample)',
    emptyNoMatch: 'No matching document',
    emptyNoMatchBody: 'Try a shorter query or clear one or more filters.',
    emptyNotIndexed: 'Not indexed',
    emptyNotIndexedBody:
      'The folder may contain documents that are not yet indexed. This sample cannot report live Drive completeness.',
    emptyInaccessible: 'Source inaccessible',
    emptyInaccessibleBody:
      'Some source files cannot be downloaded or read. Their metadata is listed where access permits.',
    emptyStale: 'Index may be stale',
    emptyStaleBody:
      'No successful synchronization has been recorded for the selected filter. Check the document page for its last indexed state.',
    loading: 'Loading documents…',
    unknown: 'Unknown',
    notStated: 'Not stated in source',
  },
  document: {
    backToArchive: 'Back to archive',
    originalFilename: 'Original filename',
    sourceVersion: 'Content version',
    sourceFolder: 'Source folder path',
    sourceLink: 'Original in Google Drive',
    openDrive: 'Open original in Google Drive',
    pageCount: 'PDF pages',
    indexedRows: 'Indexed source rows',
    metadataHeading: 'Metadata and provenance',
    colProvenance: 'Provenance',
    provenancePdf: 'Read from PDF',
    provenanceFolder: 'From Drive folder path',
    provenanceCurated: 'Curated by administrator',
    provenanceUnknown: 'Unknown',
    declaredSemester: 'Semester stated in PDF',
    folderSemester: 'Folder semester label',
    programme: 'Programme family',
    level: 'Level',
    subject: 'Subject (source text)',
    assessment: 'Assessment label',
    teacher: 'Teacher (source text)',
    documentDate: 'Date stated in PDF',
    rowsHeading: 'Indexed rows',
    rowsIntro: 'Raw source notation is displayed unchanged. Rows contain no calculated values.',
    colPage: 'Page',
    colRow: 'Row',
    colRawMark: 'Source notation',
    colKind: 'Value kind',
    colReview: 'Review status',
    kind: {
      numeric: 'Numeric',
      absence: 'Absence token',
      blank: 'Blank cell',
      dash: 'Dash placeholder',
      not_applicable: 'Not applicable',
      unparsed: 'Unparsed',
    },
    review: {
      approved: 'Validated',
      needs_review: 'Held for review',
    },
    hiddenMatricule:
      'Matricule and CIN are never displayed or used as account identity in this view.',
    notFoundTitle: 'Document not found',
    notFoundBody: 'This sample archive has no document with that identifier.',
    noLiveLinkNote: 'Synthetic sample: no live Google Drive file is linked to this record.',
  },
  auth: {
    signInTitle: 'Sign in to your account',
    signUpTitle: 'Create an account',
    signInIntro:
      'Your account credentials are separate from the name you select in the grade sheets.',
    signUpIntro:
      'Create an email and password account. Name selection happens afterwards and is never identity verification.',
    emailLabel: 'Email address',
    passwordLabel: 'Password',
    signInAction: 'Sign in',
    signUpAction: 'Create account',
    accountHint: 'Already have an account?',
    createHint: 'Need an account?',
    notConfiguredTitle: 'Authentication is not configured in this environment',
    notConfiguredBody:
      'Supabase environment values are missing. No credentials are collected or transmitted here.',
    emailOwnershipWarning:
      'In the low-friction MVP, email confirmation may be disabled: the address is not verified and account recovery may fail if it is mistyped or inaccessible.',
    confirmationNotice:
      'If email confirmation is enabled for this project, check your inbox after creating an account.',
    emailInvalid: 'Enter a valid email address.',
    passwordTooShort: 'Password must be at least 8 characters.',
    invalidCredentials: 'Incorrect email or password.',
    signUpBlocked: 'This email could not be registered. Check the address or try signing in.',
    rateLimited: 'Too many attempts. Please try again shortly.',
    serviceUnavailable: 'Authentication is temporarily unavailable.',
    accountCreated: 'Account created and signed in.',
    accountCreatedConfirm: 'Account created. Confirm your email address before signing in.',
    signedIn: 'You are signed in.',
    signOutAction: 'Sign out',
    pending: 'Working…',
  },
  account: {
    title: 'Your account',
    intro:
      'Records shown here are linked only to a name candidate you explicitly selected. That link is self-claimed and unverified.',
    unverifiedNotice:
      'Self-claimed and unverified: another account can select the same name. This is not an official transcript or proof of identity.',
    featureDisabledTitle: 'Account-linked records are currently disabled',
    featureDisabledBody:
      'Real name search and record linking remain off until the privacy, source-permission and hosting reviews pass. No synthetic profile match is shown.',
    radarTitle: 'Results Radar',
    radarDisabledBody:
      'Document activity and notification preferences are also gated. Push payloads never include names, marks or identifiers.',
    signedInBadge: 'Session active',
    sessionUnavailable: 'Your session could not be verified. Please sign in again.',
    adminAccess: 'Administration',
    signOut: 'Sign out',
  },
  notFound: {
    title: 'Page not found',
    body: 'The page you requested is not part of this archive.',
    homeAction: 'Return to archive entry',
  },
};

export type Dictionary = typeof en;

const fr: Dictionary = {
  brand: {
    name: 'M-ARK',
    descriptor: 'Résultats ISIMM',
    markLabel: 'Monogramme M-ARK',
    homeLink: 'M-ARK — Résultats ISIMM, accueil',
    independenceShort: 'Projet étudiant indépendant · Service non officiel de l’ISIMM',
    independenceFooter:
      'Projet étudiant indépendant — service non officiel de l’ISIMM ou de l’Université de Monastir. Le PDF original sur Google Drive reste la source de vérité.',
    provisional:
      'M-ARK est un nom de travail provisoire, non déposé et non approuvé par l’ISIMM.',
  },
  nav: {
    skipToContent: 'Aller au contenu',
    archive: 'Archives',
    account: 'Compte',
    signIn: 'Connexion',
    language: 'Langue',
    theme: 'Thème',
    switchToDark: 'Passer au thème sombre',
    switchToLight: 'Passer au thème clair',
    main: 'Navigation principale',
    footer: 'Informations sur le projet',
  },
  home: {
    headline: 'Retrouvez le résultat publié. Ouvrez sa source.',
    intro:
      'Un index traçable des PDF de notes de l’ISIMM publiés dans un seul dossier Google Drive. Recherchez dans les archives, puis vérifiez le document original et sa page.',
    searchLabel: 'Rechercher dans les documents publiés',
    searchPlaceholder: 'Matière, filière, évaluation ou nom de fichier',
    searchAction: 'Rechercher',
    browseHeading: 'Parcourir par filière',
    browseIntro: 'Quatre familles de formation représentées dans l’archive source.',
    programme: {
      preparatory: 'Cycle préparatoire',
      licence: 'Licence',
      engineering: 'Cycle ingénieur',
      master: 'Master',
    },
    programmeFallback: 'Autre / non précisé dans la source',
    sourceHeading: 'Origine des données',
    sourceBody:
      'Un seul dossier public Google Drive constitue la source. Chaque document est indexé avec son nom de fichier, sa version et ses références de page. La notation d’origine est conservée : ABS, cellules vides et tirets ne sont jamais convertis en zéro.',
    limitsHeading: 'Ce que cet outil ne peut pas établir',
    limitsBody:
      'Aucune moyenne, coefficient, crédit, décision de validation, classement ou prédiction n’est calculé. La sélection d’un nom dans le compte est une association déclarée par l’utilisateur et non vérifiée — elle ne prouve pas l’identité de l’étudiant.',
    sampleBadge: 'Échantillon d’archives synthétique',
    sampleNote:
      'Cette version fonctionne uniquement avec des enregistrements fictifs. Aucun nom, note ou donnée personnelle réelle n’est présent.',
  },
  archive: {
    title: 'Recherche dans les archives',
    intro: 'Filtrez les métadonnées des documents indexés. Les valeurs source sont affichées telles qu’elles figurent dans le PDF.',
    searchLabel: 'Rechercher des documents',
    searchPlaceholder: 'Matière, nom de fichier, évaluation, filière ou enseignant',
    submit: 'Appliquer les filtres',
    reset: 'Effacer les filtres',
    filtersHeading: 'Filtres',
    openFilters: 'Ouvrir les filtres',
    closeFilters: 'Fermer les filtres',
    programmeLabel: 'Famille de formation',
    levelLabel: 'Niveau',
    statusLabel: 'État de l’index',
    all: 'Tous',
    status: {
      active: 'Indexé',
      review_required: 'À vérifier',
      inaccessible: 'Source inaccessible',
      removed: 'Retiré de la source',
      unsupported: 'Type de fichier non pris en charge',
    },
    resultsHeading: 'Documents',
    resultCount: '{count} document affiché',
    resultCountPlural: '{count} documents affichés',
    colDocument: 'Document',
    colContext: 'Cadre académique',
    colMetadata: 'Métadonnées source',
    colStatus: 'État',
    colAction: 'Source',
    inspect: 'Consulter les lignes',
    openDrive: 'Ouvrir l’original sur Google Drive',
    noLiveLink: 'Lien original indisponible (échantillon synthétique)',
    emptyNoMatch: 'Aucun document correspondant',
    emptyNoMatchBody: 'Essayez une requête plus courte ou retirez un ou plusieurs filtres.',
    emptyNotIndexed: 'Non indexé',
    emptyNotIndexedBody:
      'Le dossier peut contenir des documents non encore indexés. Cet échantillon ne peut pas indiquer l’état complet du Drive en direct.',
    emptyInaccessible: 'Source inaccessible',
    emptyInaccessibleBody:
      'Certains fichiers source ne peuvent pas être téléchargés ou lus. Leurs métadonnées sont affichées lorsque l’accès le permet.',
    emptyStale: 'Index possiblement obsolète',
    emptyStaleBody:
      'Aucune synchronisation réussie n’est enregistrée pour ce filtre. Consultez la page du document pour son état d’indexation.',
    loading: 'Chargement des documents…',
    unknown: 'Inconnu',
    notStated: 'Non renseigné dans la source',
  },
  document: {
    backToArchive: 'Retour aux archives',
    originalFilename: 'Nom du fichier original',
    sourceVersion: 'Version du contenu',
    sourceFolder: 'Chemin du dossier source',
    sourceLink: 'Original sur Google Drive',
    openDrive: 'Ouvrir l’original sur Google Drive',
    pageCount: 'Pages du PDF',
    indexedRows: 'Lignes source indexées',
    metadataHeading: 'Métadonnées et provenance',
    colProvenance: 'Provenance',
    provenancePdf: 'Lu dans le PDF',
    provenanceFolder: 'Issu du chemin du dossier Drive',
    provenanceCurated: 'Corrigé par l’administrateur',
    provenanceUnknown: 'Inconnu',
    declaredSemester: 'Semestre indiqué dans le PDF',
    folderSemester: 'Semestre du dossier',
    programme: 'Famille de formation',
    level: 'Niveau',
    subject: 'Matière (texte source)',
    assessment: 'Type d’évaluation',
    teacher: 'Enseignant (texte source)',
    documentDate: 'Date indiquée dans le PDF',
    rowsHeading: 'Lignes indexées',
    rowsIntro:
      'La notation source est affichée sans modification. Aucune ligne ne contient de valeur calculée.',
    colPage: 'Page',
    colRow: 'Ligne',
    colRawMark: 'Notation source',
    colKind: 'Type de valeur',
    colReview: 'Vérification',
    kind: {
      numeric: 'Numérique',
      absence: 'Symbole d’absence',
      blank: 'Cellule vide',
      dash: 'Tiret',
      not_applicable: 'Sans objet',
      unparsed: 'Non interprété',
    },
    review: {
      approved: 'Validée',
      needs_review: 'En attente de vérification',
    },
    hiddenMatricule:
      'Le matricule et la CIN ne sont ni affichés ni utilisés comme identité de compte dans cette vue.',
    notFoundTitle: 'Document introuvable',
    notFoundBody: 'Cet échantillon d’archives ne contient aucun document avec cet identifiant.',
    noLiveLinkNote: 'Échantillon synthétique : aucun fichier Google Drive réel n’est associé à cette fiche.',
  },
  auth: {
    signInTitle: 'Se connecter à votre compte',
    signUpTitle: 'Créer un compte',
    signInIntro:
      'Vos identifiants de compte sont distincts du nom que vous sélectionnez dans les feuilles de notes.',
    signUpIntro:
      'Créez un compte avec adresse e-mail et mot de passe. La sélection du nom intervient ensuite et ne constitue jamais une vérification d’identité.',
    emailLabel: 'Adresse e-mail',
    passwordLabel: 'Mot de passe',
    signInAction: 'Se connecter',
    signUpAction: 'Créer le compte',
    accountHint: 'Vous avez déjà un compte ?',
    createHint: 'Besoin d’un compte ?',
    notConfiguredTitle: 'L’authentification n’est pas configurée dans cet environnement',
    notConfiguredBody:
      'Les paramètres Supabase sont absents. Aucun identifiant n’est collecté ni transmis ici.',
    emailOwnershipWarning:
      'Dans la version à faible friction, la confirmation par e-mail peut être désactivée : l’adresse n’est pas vérifiée et la récupération peut échouer en cas de faute de frappe ou d’adresse inaccessible.',
    confirmationNotice:
      'Si la confirmation par e-mail est activée pour ce projet, consultez votre boîte de réception après la création du compte.',
    emailInvalid: 'Saisissez une adresse e-mail valide.',
    passwordTooShort: 'Le mot de passe doit contenir au moins 8 caractères.',
    invalidCredentials: 'Adresse e-mail ou mot de passe incorrect.',
    signUpBlocked: 'Cette adresse n’a pas pu être enregistrée. Vérifiez l’adresse ou essayez de vous connecter.',
    rateLimited: 'Trop de tentatives. Veuillez réessayer dans un instant.',
    serviceUnavailable: 'L’authentification est temporairement indisponible.',
    accountCreated: 'Compte créé et connexion effectuée.',
    accountCreatedConfirm: 'Compte créé. Confirmez votre adresse e-mail avant de vous connecter.',
    signedIn: 'Vous êtes connecté.',
    signOutAction: 'Se déconnecter',
    pending: 'Traitement…',
  },
  account: {
    title: 'Votre compte',
    intro:
      'Les enregistrements affichés ici sont associés uniquement à un candidat de nom que vous avez explicitement sélectionné. Cette association est déclarée et non vérifiée.',
    unverifiedNotice:
      'Association déclarée et non vérifiée : un autre compte peut sélectionner le même nom. Ce n’est ni un relevé officiel ni une preuve d’identité.',
    featureDisabledTitle: 'Les résultats liés au compte sont désactivés',
    featureDisabledBody:
      'La recherche de noms et l’association restent désactivées jusqu’à la validation des exigences de confidentialité, d’autorisation source et d’hébergement. Aucune correspondance synthétique n’est présentée.',
    radarTitle: 'Radar des résultats',
    radarDisabledBody:
      'L’activité des documents et les préférences de notification sont également verrouillées. Les notifications ne contiennent jamais de nom, de note ou d’identifiant.',
    signedInBadge: 'Session active',
    sessionUnavailable: 'Votre session n’a pas pu être vérifiée. Veuillez vous reconnecter.',
    adminAccess: 'Administration',
    signOut: 'Se déconnecter',
  },
  notFound: {
    title: 'Page introuvable',
    body: 'La page demandée ne fait pas partie de cette archive.',
    homeAction: 'Revenir à l’accueil des archives',
  },
};

export const dictionaries: Record<Locale, Dictionary> = { en, fr };

export function getDictionary(locale: Locale): Dictionary {
  return dictionaries[locale];
}

export function isLocale(value: string | undefined): value is Locale {
  return value === 'en' || value === 'fr';
}

export function isTheme(value: string | undefined): value is Theme {
  return value === 'light' || value === 'dark';
}
