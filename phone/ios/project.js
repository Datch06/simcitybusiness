// Writes the Xcode project of the iPhone and iPad application: the few files of phone/ios/App, the icon, and the folder
// of the page. Written each time, so that the name, the identifier and the version are those of src/config.js.
import path from 'node:path';

const plist = (value, depth = 0) => {
  const pad = '\t'.repeat(depth);
  if (Array.isArray(value)) return `(\n${value.map((v) => `${pad}\t${plist(v, depth + 1)},\n`).join('')}${pad})`;
  if (value && typeof value === 'object') {
    return `{\n${Object.entries(value).map(([k, v]) => `${pad}\t"${k}" = ${plist(v, depth + 1)};\n`).join('')}${pad}}`;
  }
  return `"${String(value).replaceAll('\\', '\\\\').replaceAll('"', '\\"')}"`;
};

// An identifier of Xcode: 24 figures. Always the same for the same thing.
const id = (n) => `A0${String(n).padStart(22, '0')}`;

// sources: the folder of the Swift files, seen from the folder that holds the project.
export function project({ appId, version, build, sources, swift }) {
  const objects = {};
  let next = 0;
  const add = (body) => {
    const key = id(next += 1);
    objects[key] = body;
    return key;
  };
  const file = (at, type) => add({ isa: 'PBXFileReference', lastKnownFileType: type, name: path.posix.basename(at), path: at, sourceTree: 'SOURCE_ROOT' });
  const built = (ref) => add({ isa: 'PBXBuildFile', fileRef: ref });

  const code = swift.map((name) => file(`${sources}/${name}`, 'sourcecode.swift'));
  const resources = [
    file('Assets.xcassets', 'folder.assetcatalog'),
    file('PrivacyInfo.xcprivacy', 'text.xml'),
    // A folder reference: its files keep their places.
    file('web', 'folder'),
  ];
  const info = file('Info.plist', 'text.plist.xml');
  const app = add({ isa: 'PBXFileReference', explicitFileType: 'wrapper.application', includeInIndex: '0', path: 'App.app', sourceTree: 'BUILT_PRODUCTS_DIR' });
  const products = add({ isa: 'PBXGroup', children: [app], name: 'Products', sourceTree: '<group>' });
  const group = add({ isa: 'PBXGroup', children: [...code, ...resources, info, products], sourceTree: '<group>' });
  const phase = (isa, files) => add({ isa, buildActionMask: '2147483647', files: files.map(built), runOnlyForDeploymentPostprocessing: '0' });
  const phases = [phase('PBXSourcesBuildPhase', code), phase('PBXFrameworksBuildPhase', []), phase('PBXResourcesBuildPhase', resources)];

  const configurations = (settings) => {
    const list = [['Debug', { SWIFT_ACTIVE_COMPILATION_CONDITIONS: 'DEBUG', SWIFT_OPTIMIZATION_LEVEL: '-Onone' }], ['Release', { SWIFT_COMPILATION_MODE: 'wholemodule' }]]
      .map(([name, own]) => add({ isa: 'XCBuildConfiguration', name, buildSettings: { ...settings, ...own } }));
    return add({ isa: 'XCConfigurationList', buildConfigurations: list, defaultConfigurationIsVisible: '0', defaultConfigurationName: 'Release' });
  };
  const target = add({
    isa: 'PBXNativeTarget', name: 'App', productName: 'App', productReference: app, productType: 'com.apple.product-type.application',
    buildPhases: phases, buildRules: [], dependencies: [],
    buildConfigurationList: configurations({
      ASSETCATALOG_COMPILER_APPICON_NAME: 'AppIcon',
      CODE_SIGN_STYLE: 'Automatic',
      CURRENT_PROJECT_VERSION: build,
      GENERATE_INFOPLIST_FILE: 'NO',
      INFOPLIST_FILE: 'Info.plist',
      // Import maps, which the page is built on, came with 16.4.
      IPHONEOS_DEPLOYMENT_TARGET: '16.4',
      MARKETING_VERSION: version,
      PRODUCT_BUNDLE_IDENTIFIER: appId,
      PRODUCT_NAME: '$(TARGET_NAME)',
      SWIFT_VERSION: '5.0',
      TARGETED_DEVICE_FAMILY: '1,2',
    }),
  });
  const root = add({
    isa: 'PBXProject', compatibilityVersion: 'Xcode 14.0', developmentRegion: 'en', knownRegions: ['en', 'Base'], mainGroup: group,
    productRefGroup: products, projectDirPath: '', projectRoot: '', targets: [target],
    buildConfigurationList: configurations({ SDKROOT: 'iphoneos', CLANG_ENABLE_MODULES: 'YES' }),
  });
  return `// !$*UTF8*$!\n${plist({ archiveVersion: '1', classes: {}, objectVersion: '56', objects, rootObject: root })}\n`;
}

const xml = (value) => {
  if (typeof value === 'boolean') return `<${value}/>`;
  if (Array.isArray(value)) return `<array>${value.map(xml).join('')}</array>`;
  if (value && typeof value === 'object') return `<dict>${Object.entries(value).map(([k, v]) => `<key>${k}</key>${xml(v)}`).join('')}</dict>`;
  return `<string>${String(value).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c])}</string>`;
};

export const propertyList = (value) => '<?xml version="1.0" encoding="UTF-8"?>\n'
  + '<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">\n'
  + `<plist version="1.0">${xml(value)}</plist>\n`;

// relay: the only address the network may reach, '' for an application with no link and no address of its own.
export function information({ name, languages, appId, scheme, relay = '', waiting = {} }) {
  const all = ['UIInterfaceOrientationPortrait', 'UIInterfaceOrientationPortraitUpsideDown', 'UIInterfaceOrientationLandscapeLeft', 'UIInterfaceOrientationLandscapeRight'];
  const linked = relay && {
    GameRelay: relay,
    CFBundleURLTypes: [{ CFBundleURLName: appId, CFBundleURLSchemes: [scheme] }],
    // A relay in plain http is on this computer: the tries only.
    ...(relay.startsWith('http:') && { NSAppTransportSecurity: { NSAllowsLocalNetworking: true } }),
  };
  return propertyList({
    ...linked,
    // Read by the screen that waits for the page.
    GameWaiting: waiting,
    CFBundleDevelopmentRegion: 'en',
    CFBundleDisplayName: name,
    CFBundleExecutable: '$(EXECUTABLE_NAME)',
    CFBundleIdentifier: '$(PRODUCT_BUNDLE_IDENTIFIER)',
    CFBundleInfoDictionaryVersion: '6.0',
    CFBundleName: name,
    CFBundlePackageType: 'APPL',
    CFBundleShortVersionString: '$(MARKETING_VERSION)',
    CFBundleVersion: '$(CURRENT_PROJECT_VERSION)',
    // The page takes its language from these.
    CFBundleLocalizations: languages,
    LSRequiresIPhoneOS: true,
    ITSAppUsesNonExemptEncryption: false,
    // What the system shows before the application runs: the icon in the middle of the paper, as Android does.
    UILaunchScreen: { UIColorName: 'Paper', UIImageName: 'Splash' },
    UIApplicationSceneManifest: { UIApplicationSupportsMultipleScenes: false },
    UISupportedInterfaceOrientations: all.filter((o) => !o.endsWith('UpsideDown')),
    'UISupportedInterfaceOrientations~ipad': all,
  });
}

// Nothing is collected, nobody is followed. One of Apple's "required reason" APIs is used: UserDefaults, to keep the
// secret of a try and the fact that the application was opened before, read by this application alone (CA92.1).
// https://developer.apple.com/documentation/bundleresources/describing-use-of-required-reason-api
export const privacy = () => propertyList({
  NSPrivacyTracking: false, NSPrivacyTrackingDomains: [], NSPrivacyCollectedDataTypes: [],
  NSPrivacyAccessedAPITypes: [{ NSPrivacyAccessedAPIType: 'NSPrivacyAccessedAPICategoryUserDefaults', NSPrivacyAccessedAPITypeReasons: ['CA92.1'] }],
});
