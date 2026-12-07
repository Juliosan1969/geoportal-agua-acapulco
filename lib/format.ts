const entero = new Intl.NumberFormat("es-MX", { maximumFractionDigits: 0 });
const unDecimal = new Intl.NumberFormat("es-MX", {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});
const dosDecimales = new Intl.NumberFormat("es-MX", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function formatEntero(value: number) {
  return entero.format(value);
}

export function formatNumero(value: number | null, digits: 0 | 1 | 2 = 0) {
  if (value == null || Number.isNaN(value)) return "Sin dato";
  if (digits === 1) return unDecimal.format(value);
  if (digits === 2) return dosDecimales.format(value);
  return entero.format(value);
}

export function formatCoord(value: number) {
  return value.toFixed(5);
}
