export const initialForm = {
  projectName: 'Pieza personalizada',
  clientName: '',
  machine: 'Creality K2 Combo',
  material: 'PLA',
  grams: '85',
  pricePerKg: '0',
  wastePct: '5',
  printHours: '3',
  printMinutes: '25',
  quantity: '1',
  piecesPerPlate: '1',
  energyMode: 'phases',
  measuredKwh: '',
  tariffKwh: '0',
  warmupPowerW: '200',
  warmupMinutes: '6',
  printPowerW: '300',
  laborHours: '0',
  laborMinutes: '30',
  laborRate: '0',
  machineHourly: '0',
  designProject: '0',
  extrasPiece: '0',
  packagingPiece: '0',
  overheadPct: '0',
  marginPct: '30',
  rounding: '100',
  targetPrice: '',
};

export const money = (value) => new Intl.NumberFormat('es-CO', {
  style: 'currency', currency: 'COP', maximumFractionDigits: 0,
}).format(Number.isFinite(value) ? value : 0);

export const number = (value) => {
  const parsed = Number.parseFloat(value);
  return Number.isFinite(parsed) ? Math.max(0, parsed) : 0;
};

export const fixed = (value, digits = 2) => new Intl.NumberFormat('es-CO', {
  minimumFractionDigits: digits, maximumFractionDigits: digits,
}).format(Number.isFinite(value) ? value : 0);

export const MAX_MARGIN = 90;

export function calculate(form) {
  const grams = number(form.grams);
  const pricePerKg = number(form.pricePerKg);
  const wastePct = number(form.wastePct);
  const printMinutes = number(form.printHours) * 60 + number(form.printMinutes);
  const quantity = Math.max(1, Math.floor(number(form.quantity) || 1));
  // Gramos, tiempo y energia son los de una impresion (cama) completa.
  const piecesPerPlate = Math.max(1, Math.floor(number(form.piecesPerPlate) || 1));
  const plates = Math.ceil(quantity / piecesPerPlate);
  const tariff = number(form.tariffKwh);
  const laborMinutes = number(form.laborHours) * 60 + number(form.laborMinutes);
  const laborRate = number(form.laborRate);
  const machineHourly = number(form.machineHourly);
  const designProject = number(form.designProject);
  const extrasPiece = number(form.extrasPiece);
  const packagingPiece = number(form.packagingPiece);
  const overheadPct = number(form.overheadPct);
  const marginPct = Math.min(MAX_MARGIN, number(form.marginPct));
  const rounding = number(form.rounding);

  const materialGrams = (grams / piecesPerPlate) * (1 + wastePct / 100);
  const materialCost = (materialGrams * pricePerKg) / 1000;
  const warmupMins = Math.min(printMinutes, number(form.warmupMinutes));
  const remainingMins = Math.max(0, printMinutes - number(form.warmupMinutes));
  const estimatedKwh = (
    number(form.warmupPowerW) * warmupMins + number(form.printPowerW) * remainingMins
  ) / 60000;
  const useMeasured = form.energyMode === 'measured' && form.measuredKwh !== '';
  const energyKwh = useMeasured ? number(form.measuredKwh) : estimatedKwh;
  const energyKwhPiece = energyKwh / piecesPerPlate;
  const energyCost = energyKwhPiece * tariff;
  const laborCost = (laborMinutes / 60) * laborRate;
  const machineCost = (printMinutes / 60 / piecesPerPlate) * machineHourly;
  const designShare = designProject / quantity;
  const directCost = materialCost + energyCost + laborCost + machineCost + extrasPiece + packagingPiece + designShare;
  const overheadCost = directCost * overheadPct / 100;
  const unitCost = directCost + overheadCost;
  const unroundedPrice = unitCost / (1 - marginPct / 100);
  const suggestedUnitPrice = rounding > 0 ? Math.max(0, Math.ceil(unroundedPrice / rounding - 1e-9)) * rounding : unroundedPrice;
  const targetPrice = number(form.targetPrice);
  const hasTargetPrice = form.targetPrice !== '' && targetPrice > 0;
  const chargedUnitPrice = hasTargetPrice ? targetPrice : suggestedUnitPrice;
  const unitProfit = chargedUnitPrice - unitCost;
  const effectiveMargin = chargedUnitPrice > 0 ? (unitProfit / chargedUnitPrice) * 100 : 0;
  const projectCost = unitCost * quantity;
  const projectRevenue = chargedUnitPrice * quantity;
  const projectProfit = projectRevenue - projectCost;
  // Costos que casi siempre existen: si quedan en 0, el resultado sale por debajo del real.
  const missing = [
    [grams, 'gramos de material'], [pricePerKg, 'precio del filamento'], [printMinutes, 'tiempo de impresión'],
    [tariff, 'tarifa de energía'], [laborMinutes > 0 ? laborRate : 1, 'valor de la hora de trabajo'],
  ].filter(([value]) => value <= 0).map(([, label]) => label);
  const targetReached = effectiveMargin + 0.0001 >= marginPct;

  return {
    grams, materialGrams, materialCost, printMinutes, quantity, piecesPerPlate, plates, energyKwhPiece, missing, estimatedKwh, energyKwh,
    useMeasured, energyCost, laborMinutes, laborCost, machineCost, designShare,
    extrasPiece, packagingPiece, directCost, overheadCost, unitCost, unroundedPrice,
    suggestedUnitPrice, chargedUnitPrice, unitProfit, effectiveMargin, projectCost,
    projectRevenue, projectProfit, marginPct, hasTargetPrice, targetReached,
    materialPricePerGram: pricePerKg / 1000,
  };
}
