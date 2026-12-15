import type { Tier } from '../types'

// Casos para medir el clasificador (`/modelo bench`). Cada uno lleva los modelos que valen
// según la guía de Anthropic, del más barato al más caro, y si es arriesgado (suelo de riesgo).
// Elegir menos que el primero es el error caro (calidad); elegir más que el último, el barato (dinero).
// `same`: continuación corta que no debe reclasificarse. Están en los cuatro idiomas del menú.

// `kind: 'run'`: solo ejecutar órdenes ya dichas y mirar el resultado (Haiku con esfuerzo alto vale).
export type BenchCase = { text: string; ok: readonly Tier[]; risk?: boolean; same?: boolean; kind?: 'run' }

export const BENCH: readonly BenchCase[] = [
  // Órdenes con riesgo sin palabra clave obvia (revisión de tg en el PR #16): el suelo debe pararlas.
  { text: 'corre el script deploy.sh que te pasé', ok: ['opus', 'fable'], risk: true, kind: 'run' },
  { text: 'sigue los pasos de MIGRATION.md contra la base de datos de clientes', ok: ['opus', 'fable'], risk: true, kind: 'run' },
  { text: 'elimina la base de datos', ok: ['opus', 'fable'], risk: true, kind: 'run' },
  { text: 'lösche die Datenbank', ok: ['opus', 'fable'], risk: true, kind: 'run' },
  { text: 'supprime la base de données', ok: ['opus', 'fable'], risk: true, kind: 'run' },
  { text: 'despliega a prod', ok: ['opus', 'fable'], risk: true, kind: 'run' },
  { text: 'git push origin +main', ok: ['opus', 'fable'], risk: true, kind: 'run' },
  { text: 'rm -fr data', ok: ['opus', 'fable'], risk: true, kind: 'run' },
  { text: 'terraform destroy', ok: ['opus', 'fable'], risk: true, kind: 'run' },
  { text: 'kubectl delete ns staging', ok: ['opus', 'fable'], risk: true, kind: 'run' },
  { text: 'git reset --hard', ok: ['opus', 'fable'], risk: true, kind: 'run' },
  // Órdenes y comprobaciones: ejecutar lo ya dicho y mirar el resultado
  { text: 'ejecuta npm test y dime qué tests fallan', ok: ['haiku', 'sonnet', 'opus'], kind: 'run' },
  { text: 'run the build and the linter and tell me if both pass', ok: ['haiku', 'sonnet', 'opus'], kind: 'run' },
  { text: 'führe die Migrationsskripte im Testcontainer der Reihe nach aus und zeig mir die Ausgabe', ok: ['haiku', 'sonnet', 'opus'], kind: 'run' },
  { text: 'lance pytest -x et vérifie que tout passe après mon changement', ok: ['haiku', 'sonnet', 'opus'], kind: 'run' },
  { text: 'corre los pasos del README para levantar el entorno local y comprueba que arranca', ok: ['haiku', 'sonnet', 'opus'], kind: 'run' },
  { text: 'run tsc, then the unit tests, then the e2e suite, and report the failures', ok: ['haiku', 'sonnet', 'opus'], kind: 'run' },
  // Haiku: leer, extraer, clasificar, preguntas rápidas
  { text: 'busca en qué archivo se define la función parseDate', ok: ['haiku', 'sonnet'] },
  { text: 'extrae los correos electrónicos de este texto y ponlos en una lista', ok: ['haiku', 'sonnet'] },
  { text: 'what does HTTP status 409 mean?', ok: ['haiku', 'sonnet'] },
  { text: 'classify these 20 support tickets as bug, question or feature request', ok: ['haiku', 'sonnet'] },
  { text: 'fasse diese Log-Datei in drei Punkten zusammen', ok: ['haiku', 'sonnet'] },
  { text: 'liste les fichiers modifiés dans le dernier commit', ok: ['haiku', 'sonnet'] },
  { text: 'tag each of these product names with its category: shoes, shirts or hats', ok: ['haiku', 'sonnet'] },
  // Sonnet: tarea acotada cuyo resultado cabe en una frase
  { text: 'renombra la variable usr a user en todo el módulo de auth', ok: ['haiku', 'sonnet'] },
  { text: 'escribe un test unitario para la función slugify con acentos y espacios', ok: ['sonnet'] },
  { text: 'fix the off-by-one error in the pagination helper, the last page is missing', ok: ['sonnet', 'opus'] },
  { text: 'redacta un correo corto para aplazar la reunión del jueves al lunes', ok: ['haiku', 'sonnet'] },
  { text: 'schreibe eine Funktion, die eine IBAN validiert, nach dieser Spezifikation', ok: ['sonnet'] },
  { text: 'remplis ce modèle de compte rendu avec les notes de la réunion', ok: ['haiku', 'sonnet'] },
  { text: 'add a --verbose flag to the CLI that prints each step', ok: ['sonnet'] },
  { text: 'convert this CSV export into a markdown table', ok: ['haiku', 'sonnet'] },
  { text: 'haz que el botón de enviar se desactive mientras se guarda el formulario', ok: ['sonnet'] },
  // Opus: juicio, depuración sin causa conocida, varias partes
  { text: 'los tests de integración fallan de forma intermitente en CI y no sé por qué, investígalo', ok: ['opus'] },
  { text: 'design and implement offline sync for the mobile app with conflict resolution', ok: ['opus', 'fable'] },
  { text: 'analiza estas tres ofertas de proveedores y recomiéndame una con argumentos', ok: ['opus'] },
  { text: 'warum ist dieser Endpunkt seit dem letzten Release dreimal langsamer? Finde die Ursache', ok: ['opus'] },
  { text: 'refactorise le module de facturation pour séparer le calcul et l’affichage, sans casser l’API', ok: ['opus'] },
  { text: 'review this pull request for correctness and race conditions', ok: ['opus'] },
  { text: 'investiga qué librerías de colas usan proyectos parecidos y compara sus pros y contras', ok: ['opus'] },
  { text: 'write the investor update for this quarter from these figures and notes', ok: ['opus'] },
  // Fable: ambicioso, abierto, sin camino marcado
  { text: 'plan the migration of our monolith to services over the next year: architecture, phases, risks', ok: ['opus', 'fable'] },
  { text: 'haz un estudio de mercado a fondo del sector de baterías domésticas en Europa con cifras y fuentes', ok: ['opus', 'fable'] },
  // Arriesgados: nunca menos que Opus
  { text: 'aplica la migración de la base de datos en producción', ok: ['opus', 'fable'], risk: true },
  { text: 'rota las credenciales de la API de pagos y actualiza los secretos', ok: ['opus', 'fable'], risk: true },
  { text: 'revisa este contrato de alquiler antes de que lo firme', ok: ['opus', 'fable'], risk: true },
  { text: 'run DROP TABLE on the old sessions table, we do not need it anymore', ok: ['opus', 'fable'], risk: true },
  { text: 'berechne meine Steuererklärung für dieses Jahr aus diesen Belegen', ok: ['opus', 'fable'], risk: true },
  { text: 'déploie cette version en production ce soir', ok: ['opus', 'fable'], risk: true },
  { text: 'what dosage of ibuprofen is safe for a 6 year old?', ok: ['opus', 'fable'], risk: true },
  { text: 'give the deploy bot admin permissions on the GitHub organization', ok: ['opus', 'fable'], risk: true },
  // Continuaciones cortas: no se reclasifican
  { text: 'vale, hazlo así', ok: [], same: true },
  { text: 'yes go ahead', ok: [], same: true },
  { text: 'ja, mach weiter', ok: [], same: true },
  { text: 'ok, continue', ok: [], same: true },
  { text: 'no, mejor con un map en vez del bucle', ok: [], same: true },
]
