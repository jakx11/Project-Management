import type { PlantPort } from '../../../shared/plant/types';
import { plantDigest } from './digest';
import { initialDocument } from './initial';
import { PLANT_SCHEDULE_TEMPLATE } from './schedule-template';
import { plantReport } from './report';
import { parsePlant } from './schema';
import type { PlantData } from './types';

// El puerto que `src/main` inyecta en el núcleo. El documento que llega a `digest` ya pasó por `parse`.

export const energyPlantPort: PlantPort = {
  scheduleTemplate: PLANT_SCHEDULE_TEMPLATE,
  empty: initialDocument,
  parse: parsePlant,
  digest: (doc, context) => plantDigest(doc as PlantData, context),
  report: (doc, context) => plantReport(doc as PlantData, context),
};
