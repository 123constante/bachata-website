// What the meet-up parts are given to show. No reading or saving happens in the parts themselves.
export type MeetFace = { name: string; photo: string | null };

/** One thing to be up for. `faces` holds at most what the server sent: tiny blurred ones until `on`, then sharp with names. */
export type MeetOption = { id: string; label: string; count: number; faces: MeetFace[]; on: boolean; canReport?: boolean; reported?: boolean; /** Picked, but the party can still be chosen ("Not sure yet", or the party was hidden). */ again?: boolean };

export type MeetParty = { id: string; name: string; venue: string | null; count: number; faces: MeetFace[] };

/** A place someone added. `count` includes the person who added it. */
export type MeetPlace = { id: string; text: string; by: string; count: number; faces: MeetFace[]; agreed: boolean; mine: boolean; reported?: boolean };
