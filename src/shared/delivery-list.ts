// Lista de entrega: los grupos y puntos que puede traer una planta para «Transferencia y cierre». Tipo neutro: el
// módulo de PMO y el de Plantas Nuevas no se importan entre sí; la composición (`src/renderer`) los une.

export interface DeliveryGroup {
  groupId: string;
  name: string;
}

export interface DeliveryPoint {
  pointId: string;
  groupId: string;
  text: string;
  critical: boolean;
  owner: string | null;
  suggestedFolder: string | null;
  isFinalActPoint: boolean;
}

export interface DeliveryList {
  groups: readonly DeliveryGroup[];
  points: readonly DeliveryPoint[];
}
