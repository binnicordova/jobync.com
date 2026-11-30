import {createJobBoards, type JobBoardsPort} from "./jobBoardsClient";

export type {JobBoardsPort} from "./jobBoardsClient";

/** iOS and Android: native apps have no CORS, so they call the boards directly. */
export const jobBoards: JobBoardsPort = createJobBoards();
