/**
 * The background cut-out for an accepted profile photo: the person on the site colour, or
 * null = no cut-out, use the photo as it is. Seam only: a later job adds the model, so this
 * answers "no cut-out" at once and the uploader shows no spinner and no choice.
 */
export const cutOutPhoto = async (_photo: Blob): Promise<Blob | null> => null;
