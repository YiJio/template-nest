// image / file hosting. delete this file and `npm uninstall @imagekit/nodejs` if unused
// packages
import ImageKit from '@imagekit/nodejs';

let client: ImageKit | undefined;

// created on first use so the server still starts without keys
export const getImageKit = () => (client ??= new ImageKit({ privateKey: process.env.IMAGEKIT_PRIVATE_KEY }));

export async function uploadImage(base64: string, fileName: string) {
	const result = await getImageKit().files.upload({ file: base64, fileName });
	return result.url;
}
