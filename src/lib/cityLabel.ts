/** A city's row text: the country is added only when another row in the same list has the same name. */
export const cityLabel = (name: string, country: string | undefined, names: string[]): string =>
  country && names.filter((n) => n === name).length > 1 ? `${name}, ${country}` : name;
