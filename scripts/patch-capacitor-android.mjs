import fs from 'node:fs/promises';
import path from 'node:path';
const file = path.resolve('android/variables.gradle');
try {
  let source = await fs.readFile(file, 'utf8');
  if (!/minSdkVersion\s*=\s*\d+/.test(source)) {
    console.warn('Could not find minSdkVersion in android/variables.gradle. Please set minSdkVersion = 26 manually as required by @capacitor/inappbrowser v8.');
    process.exit(0);
  }
  source = source.replace(/minSdkVersion\s*=\s*\d+/, 'minSdkVersion = 26');
  await fs.writeFile(file, source);
  console.log('Android minSdkVersion set to 26 for Capacitor InAppBrowser.');
} catch (error) {
  if (error.code === 'ENOENT') console.log('Android project not added yet; minSdkVersion will be patched after npx cap add android.');
  else throw error;
}
