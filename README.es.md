# model-router

[English](README.md) · **Español** · [Deutsch](README.de.md) · [Français](README.fr.md) · [Web](https://luispuertollano.github.io/claude-model-router/)

**El modelo y el esfuerzo de Claude adecuados para cada conversación, siguiendo la guía de Anthropic, sin reprocesar el contexto a tus espaldas.**

![Menú del enrutador en Claude Code](docs/img/shots/menu-app.png)

<img src="docs/img/shots/menu-sage.png" alt="Paleta verde salvia" width="49%"> <img src="docs/img/shots/menu-night.png" alt="Paleta azul noche" width="49%">

![Terminal, azul noche](docs/img/shots/term-night.png)
![Terminal, crema oscura](docs/img/shots/term-cream.png)

*Capturas reales. App de escritorio: colores de la app, verde salvia y azul noche. Terminal (Claude Code CLI): azul noche y crema oscura.*

Casi todo el mundo usa el mismo modelo y el mismo esfuerzo para todo: paga de más en lo sencillo y se queda corto en lo difícil. Este plugin lo resuelve:

- **Claude Code: un botón `↯ Enrutador ▾` junto al selector de modelo.** Abre un menú encima del cuadro de texto: *Modo* (modelo de la app, *Sugerir*, *Auto*), *Fijar* Haiku, Sonnet, Opus o Fable, *Esfuerzo* (low → max) e *Idioma* (ES, EN, DE, FR). Cada conversación recuerda su modo; las nuevas empiezan apagadas.
- **Haiku clasifica tu mensaje** con las reglas de [*Which Claude model should you build with?*](https://claude.dev/blog/which-claude-model-should-you-build-with/) de Anthropic: Haiku para lo simple y repetitivo, Sonnet para lo acotado, Opus por defecto y Fable solo para lo ambicioso y abierto. El esfuerzo sale de cuatro preguntas: ¿ida y vuelta? `low` · ¿un error saldría caro? `high` · ¿trabajo largo y crítico? `xhigh` · si no, `medium`.
- **Sin gastos ocultos.** Cambiar de modelo a mitad de conversación reprocesa todo el contexto, porque la caché es de cada modelo. Por eso la mod solo cambia sola cuando no cuesta nada más: en el **primer mensaje**, o cuando la caché ya caducó (dura 5 minutos o 1 hora, y cada petición dice cuál). Si no, **sugiere**, enseña los tokens que costaría y no cambia nada hasta que pulsas *Cambiar*. Dos excepciones, ambas de [claude-router](https://github.com/alexei-led/claude-router): en *Auto* baja sola a mitad de tarea cuando la caché del modelo nuevo se paga antes de que la racha suela acabar (una racha de órdenes y comprobaciones con un 90 % de seguridad del clasificador, un Bash correcto sin ediciones después, al menos 8 peticiones desde el último cambio, y recuperada en 6 peticiones o menos); y **sube** un nivel cuando Bash o Edit repiten el mismo error tras una edición. Una sugerencia de bajar también dice en cuántas peticiones se recupera.
- **Órdenes y comprobaciones con Haiku.** Un mensaje que solo ejecuta órdenes o comprobaciones ya dichas (los tests, la compilación, el linter, una lista de pasos) va a Haiku con esfuerzo alto cuando el clasificador está seguro al menos al 80 % y el trabajo es de esfuerzo bajo o medio. Esas rachas duran muchas peticiones, así que Haiku recupera lo que cuesta escribir su caché. Si la racha empieza a editar ficheros, Auto vuelve al modelo de antes. El suelo de riesgo sigue mandando, también en mensajes cortos, continuaciones y subagentes.
- **Suelo de riesgo.** Si un error sería difícil de deshacer (producción o despliegues, borrar o migrar datos reales, seguridad, credenciales, dinero, contratos, impuestos, temas legales o médicos), nunca elige menos que **Opus con esfuerzo alto**. Lo marca el clasificador, y unas palabras clave en cuatro idiomas lo detectan si el clasificador no lo hace. El modelo que elijas a mano sigue mandando.
- **Subagentes más baratos.** En *Auto*, Explore va a Haiku y los demás subagentes genéricos se clasifican, sin pasar nunca del modelo de la conversación. Lo que gastan cuenta en *Gasto*.
- **Aprende tus objetivos.** Cuando lo corriges (fijas otro modelo, o eliges *Seguir igual* cuando propone cambiar en el primer mensaje), guarda el comienzo del mensaje y lo que elegiste. Las 20 últimas correcciones van como ejemplos al clasificador, que las sigue cuando llega algo parecido. Solo se guardan en tu equipo; `/modelo olvidar` o el botón *Olvidar* las borran.
- **Funciona con tus skills.** Claude Code ya carga sola la skill instalada que encaja con la tarea, con cualquier modelo; el enrutador nunca la añade al prompt (hacerlo a mitad de conversación vaciaría la caché). Cuando una skill guió la tarea y corriges al enrutador hacia un modelo más barato, la corrección se guarda «con la skill X», y el clasificador aprende que para ese tipo de tarea basta ese modelo gracias a la skill. Solo se guarda el nombre de la skill. Puedes crear una skill así con skill-creator o [skill-distill](https://github.com/sybil-solutions/skill-distill) (con un modelo más barato como alumno) e instalarla en `~/.claude/skills`; instalarla es cosa tuya.
- **Prueba un modelo más barato antes de fiarte (`/modelo probar`).** Tras una tarea que salió bien, `/modelo probar sonnet` (o `haiku`) enseña lo que costaría probarla; `/modelo probar sonnet go` le pide al modelo de la conversación que lance 3 subagentes con ese modelo, cada uno en su worktree de git, con tu mensaje original, y que los compare con su propio resultado con una lista de comprobaciones. Decides tú: `/modelo probar ok` guarda una decisión «probado 3/3» que el clasificador toma como pista (no como regla) para tareas parecidas, y caduca cuando cambia la versión de ese modelo; `/modelo probar no` no guarda nada. Lo que cuesta la prueba sale aparte del *Gasto*. Solo en Claude Code, nunca en segundo plano y con los permisos de Claude Code. No se prueban las tareas con riesgo ni las que actúan fuera del repositorio (despliegues, correos, bases de datos).
- **Muestra lo que ahorras.** La fila *Gasto* del menú dice cuánto lleva costado esta conversación (clasificador incluido) y cuánto habría costado siempre con Opus, a precios de lista.
- **Chat y Cowork: la skill `model-advisor`.** Te dice en una línea qué modelo y esfuerzo elegir, y escribe un traspaso a una conversación nueva cuando cambiar a mitad saldría caro. En Cowork, el subagente `haiku-reader` hace la lectura larga con Haiku (experimental: la documentación de Cowork aún no dice si respeta el modelo del subagente).

![Sugerencia con el coste de cambiar](docs/img/es/band.svg)

![Cuándo cambia solo y cuándo pregunta](docs/img/es/flow.svg)

## Instalación

**Claude Code, terminal:**

```
/plugin install model-router --marketplace LuisPuertollano/claude-model-router
```

Responde `y` a *Add marketplace?*, elige el ámbito *user* con Enter y verás `Installed model-router. Plugin is now active.` Desde una consola:

```bash
claude plugin install model-router --marketplace LuisPuertollano/claude-model-router
```

**App de escritorio, Chat y Cowork:** pulsa **+** junto al cuadro de texto → **Plugins** → **Add marketplace** con `LuisPuertollano/claude-model-router` → **Add plugin**.

**Opcional, para que el asesor actúe solo en Chat y Cowork**, pega esto en claude.ai → Ajustes → Perfil → preferencias personales:

```
Al empezar cada tarea nueva, usa la skill model-advisor para decirme en una línea qué modelo de Claude y qué nivel de esfuerzo le van. Si cambiar a mitad de conversación reprocesaría un contexto largo, propón una conversación nueva con un traspaso.
```

## Uso (Claude Code)

| Control | Efecto (solo en esta conversación) |
| --- | --- |
| Modo: *Modelo de la app* | Apagado: se usa el modelo elegido en la app. |
| Modo: *Sugerir* | Muestra la sugerencia; nada cambia hasta que pulses *Cambiar*. |
| Modo: *Auto* | Elige en el primer mensaje y cuando la caché ya caducó; si no, solo sugiere subir, con su coste. |
| Fijar: *Opus…* | Fija ese modelo en esta conversación. |
| Esfuerzo: *low … max* | Cambia solo el esfuerzo. Con un modelo elegido lo mantiene (no reprocesa); sin ninguno no fija nada y se aplica al modelo de la app. `/modelo high` hace lo mismo. |
| Paleta: ▭ ▭ ▭ ▭ ▭ ▭ (seis rectángulos junto al título) | Colores solo del menú del enrutador, no del resto de la app: de más clara a más oscura: claro, crema clara, verde salvia, crema oscura, oscuro o azul noche. La activa lleva un ✓; pulsarla otra vez vuelve a los colores de la app. Vale para todas las conversaciones. |
| Idioma: *ES · EN · DE · FR* | Idioma de la mod (todas las conversaciones). |
| `/modelo opus high` | Fija modelo y esfuerzo. |
| `/modelo libre` | Vuelve al modelo de la app. |
| `/modelo idioma es` | Cambia el idioma. |
| Fila *Gasto* | Coste de esta conversación frente a siempre Opus, y de cuántas decisiones tuyas aprende. |
| `/modelo olvidar` | Olvida tus decisiones aprendidas y el registro (también el botón *Olvidar*). |
| `/modelo log` | Las últimas decisiones del enrutador: modelo, esfuerzo, si lo aplicó, lo sugirió o siguió igual, y por qué. |
| `/modelo bench` | Mide el clasificador con 39 casos publicados (cerca de un céntimo de Haiku). |
| `/modelo probar sonnet` · `… go` · `ok` · `no` | Prueba la última tarea con un modelo más barato: enseña el coste, lanza 3 subagentes en worktrees y solo guarda «probado 3/3» con tu `ok`. |

Un punto (•) en el botón indica una sugerencia pendiente. El idioma de la mod parte del ajuste `language` de Claude Code.

El árbol de decisiones completo, con diagramas: [DECISION-TREE.md](DECISION-TREE.md#español). Los modelos que tu cuenta no puede usar (Fable, por ejemplo) se detectan una vez y se sustituyen por el siguiente hacia abajo.

## Coste

Cada mensaje que se clasifica cuesta una llamada corta a Haiku 5.5: unos 0,00015 $, y cerca de 1,6 s antes de enviarse (medido: 39 de 39 casos publicados enrutados como dice la guía de Anthropic). Cómo se comprobó cada cosa y cómo repetirlo: [docs/verification.md](docs/verification.md). Las respuestas cortas («sí», «hazlo») no se clasifican. Con el enrutador apagado no se hace ninguna llamada.

## Límites

- El botón y el menú solo existen en **Claude Code**. En el Chat y en Cowork nada puede cambiar el modelo de la conversación: ahí el plugin aconseja y tú cambias.
- El selector de modelo de la app no cambia de aspecto; el modelo que se usa es el que indica el botón del enrutador.
- La estimación de coste usa precios de lista; con una suscripción cuenta en tokens, no en dinero.
- Apagar el enrutador a mitad de conversación devuelve el modelo de la app, y eso también reprocesa el contexto. La mod avisa.

## Comparado con plugins parecidos

Lo que dice el README de cada uno (comprobado el 2026-12-01; «—» quiere decir que no lo dice). Elige el que encaje con tu forma de trabajar.

| | model-router | [AutoMode](https://github.com/mralexivy/AutoMode) | [laya-router](https://github.com/marcreichel/laya-router) |
| --- | --- | --- | --- |
| Cómo clasifica | Una llamada a Haiku | Reglas y 2–4 llamadas a Haiku como juez | Un clasificador local (servicio en Docker) |
| Cambia a mitad de conversación | Solo cuando no cuesta nada más (primer mensaje, caché caducada); si no, sugiere | Sí, y enseña cuándo compensa | No: solo el primer mensaje; después sugiere |
| Suelo de riesgo | Sí: Opus, esfuerzo alto | Sí | — |
| Gasto que enseña | Frente a usar siempre Opus | Frente al modelo de partida | — |
| Aprende de tus correcciones | Sí, tus 20 últimas | Aprende de sus propias sesiones | Registra tus cambios con `/model` para calibrar |
| Benchmark publicado | 39 casos, [resultados](docs/verification.md) | Sí | — |
| Qué más hay que instalar | Nada | Nada | Docker |
| Chat y Cowork | Skill asesora | — | — |

## Licencia

MIT
