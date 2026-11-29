import {getDocumentAsync} from "expo-document-picker";
import type {ResumeFilePicker} from "../application/importResumeFromPdf";

/**
 * System document picker, limited to PDFs. Same code on iOS, Android and
 * web; the file is copied to the app cache so native readers get a file:// URI.
 */
export const pickResumeFile: ResumeFilePicker = async () => {
    const result = await getDocumentAsync({
        type: "application/pdf",
        copyToCacheDirectory: true,
        multiple: false,
    });
    if (result.canceled) return null;

    const asset = result.assets[0];
    if (!asset) return null;
    return {
        name: asset.name,
        uri: asset.uri,
        mimeType: asset.mimeType ?? null,
        size: asset.size ?? null,
    };
};
