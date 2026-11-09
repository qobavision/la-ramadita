/** Compara textos de buscador sin distinguir mayúsculas ni tildes. */
export function sinTilde(texto: string | null | undefined): string {
  return (texto ?? '')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .trim();
}

export function coincideBusqueda(campo: string | null | undefined, consulta: string | null | undefined): boolean {
  const q = sinTilde(consulta);
  return q.length === 0 || sinTilde(campo).includes(q);
}
