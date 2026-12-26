import { describe, expect, it } from 'vitest';
import { visibleTexts } from './visible-texts.test-utils';

// CR-19: la app trata de usted. Ningún texto visible del código ni del catálogo usa formas de tú.

/** Segunda persona y posesivos: no hay lectura posible de usted. */
const PRONOUNS =
  /(^|[^\p{L}])(tú|tu|tus|ti|contigo|tienes|puedes|quieres|debes|estás|eres|vas|haces|sabes|necesitas|verás|podrás|tendrás|elijas|quieras|puedas|tengas|cambies|pulses|hayas|cierres|importes)(?![\p{L}])/u;
/** Imperativos de tú con pronombre («guárdalo») y verbos en segunda persona («escribiste», «tenías»). Van en lista
    porque «guárdelo» (usted) y «existe» tienen la misma forma que ellos. */
const CLITICS =
  /(^|[^\p{L}])(guárdal[oa]s?|descártal[oa]s?|revísal[oa]s?|elígel[oa]s?|ábrel[oa]s?|impórtal[oa]s?|corrígel[oa]s?|recupéral[oa]s?|muével[oa]s?|quítal[oa]s?|ciérral[oa]s?|déjal[oa]s?|úsal[oa]s?|cámbial[oa]s?)(?![\p{L}])/iu;
const PAST =
  /(^|[^\p{L}])(escribiste|publicaste|dejaste|capturaste|creaste|llegaste|guardaste|elegiste|cambiaste|hiciste|tuviste|marcaste|agregaste|editabas|tenías|escribías|publicabas|estabas|podías)(?![\p{L}])/iu;
/**
 * Imperativos de tú. Al empezar una frase basta el verbo, con o sin artículo detrás («Corrige lo marcado», «Revisa
 * que…»); en medio, tras «y», «o», «luego» o la coma, hace falta lo que le sigue.
 */
const VERBS =
  'Abre|Acorta|Actualiza|Agrega|Ajusta|Apunta|Avisa|Busca|Califica|Cambia|Captura|Carga|Cierra|Comprueba|Completa|Confirma|Copia|Corrige|Crea|Define|Deja|Elige|Entra|Escribe|Guarda|Importa|Indica|Instala|Intenta|Marca|Mueve|Pulsa|Quita|Recupera|Registra|Renombra|Revisa|Selecciona|Usa|Vuelve|Descarta|Edita|Elimina|Exporta|Imprime|Mira|Pon|Haz|Ten';
const IMPERATIVES = new RegExp(`(^|[.:;¿¡!?»] +|^«)(${VERBS})(?![\\p{L}])(?= )`, 'u');
const CHAINED = new RegExp(`(^|[^\\p{L}])(y|o|luego) (${VERBS.toLowerCase()}) (el|la|los|las|a|lo)\\b`, 'u');

/** Frases en tercera persona o sustantivos que coinciden con la forma de un imperativo. */
const THIRD_PERSON =
  /^(Marca y modelo|Copia publicada|Vuelve a su estado anterior|Usa una tecnología|Define el puntaje|Deja de ser hito)|publica las copias y busca|copias de solo lectura de sus proyectos y busca/;

describe('cambios-2-3 · trato de usted (CR-19)', () => {
  const texts = visibleTexts().filter((t) => / /.test(t.text));

  it.each([
    ['segunda persona', PRONOUNS],
    ['imperativo con pronombre', CLITICS],
    ['pretérito de tú', PAST],
    ['imperativo de tú', IMPERATIVES],
    ['imperativo encadenado', CHAINED],
  ])('sin %s', (_, pattern) => {
    expect(
      texts
        .filter((t) => pattern.test(t.text) && !THIRD_PERSON.test(t.text))
        .map((t) => `${t.file}:${String(t.line)} ${t.text}`),
    ).toEqual([]);
  });
});
