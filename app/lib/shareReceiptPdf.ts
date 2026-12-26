import { Share } from "@capacitor/share";

export async function shareReceiptPdf(
  fileUri: string,
  fileName: string
) {
  await Share.share({
    title: "Green Woods Booking Receipt",
    text: `Dear Guest,

Thank you for choosing Green Woods 🌿

Please find your booking receipt attached.

Regards,
Green Woods Team`,
    url: fileUri,
    dialogTitle: "Share Green Woods Receipt",
  });
}
