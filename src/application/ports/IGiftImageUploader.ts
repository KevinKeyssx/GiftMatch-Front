export interface IGiftImageUploader {
  uploadGiftImage(file: File): Promise<string>;
}
