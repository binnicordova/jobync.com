import {atom} from "jotai";
import {atomWithStorage} from "jotai/utils";
import type {UserResumeData} from "@/models/user";
import {storage} from "@/utils/storage";

const USER_RESUME_STORAGE_KEY = "user_resume_data";
const USER_HAS_RESUME_PROFILE_KEY = "user_has_resume_profile";

export const userResumeDataAtom = atomWithStorage<UserResumeData | null>(
    USER_RESUME_STORAGE_KEY,
    null,
    storage,
    {
        getOnInit: true,
    }
);

export const userHasResumeProfileAtom = atomWithStorage<boolean>(
    USER_HAS_RESUME_PROFILE_KEY,
    false,
    storage,
    {
        getOnInit: true,
    }
);

export const saveUserResumeDataAtom = atom(
    null,
    (_get, set, payload: UserResumeData) => {
        set(userResumeDataAtom, payload);
        set(userHasResumeProfileAtom, true);
    }
);
