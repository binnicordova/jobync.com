import * as FileSystem from "expo-file-system/legacy";
import * as Linking from "expo-linking";
import * as Print from "expo-print";
import * as Sharing from "expo-sharing";

const sanitizeName = (value: string) => value.replace(/[^a-zA-Z0-9_-]/g, "_");

export const createPdfFromHtml = async (html: string, fileName: string) => {
    const printResult = await Print.printToFileAsync({html, base64: false});

    const safeName = sanitizeName(fileName);
    const targetUri = `${FileSystem.cacheDirectory}${safeName}.pdf`;

    await FileSystem.copyAsync({
        from: printResult.uri,
        to: targetUri,
    });

    return targetUri;
};

export const previewPdf = async (uri?: string) => {
    if (!uri) return;
    await Linking.openURL(uri);
};

export const sharePdf = async (uri?: string) => {
    if (!uri) return;

    const canShare = await Sharing.isAvailableAsync();
    if (!canShare) {
        await Linking.openURL(uri);
        return;
    }

    await Sharing.shareAsync(uri, {
        mimeType: "application/pdf",
        dialogTitle: "Share PDF",
    });
};

export const shareManyPdfs = async (uris: string[]) => {
    const valid = uris.filter(Boolean);
    if (valid.length === 0) return;

    const canShare = await Sharing.isAvailableAsync();
    if (!canShare) {
        await Linking.openURL(valid[0]);
        return;
    }

    // shareAsync supports a single URI; we provide one-by-one for both docs.
    for (const uri of valid) {
        await Sharing.shareAsync(uri, {
            mimeType: "application/pdf",
            dialogTitle: "Share PDF",
        });
    }
};
