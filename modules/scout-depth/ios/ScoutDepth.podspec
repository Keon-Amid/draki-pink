# Local Expo module (modules/scout-depth). Modeled on node_modules/expo-symbols/ios/ExpoSymbols.podspec,
# minus the package.json read: a local module has no package.json of its own.
Pod::Spec.new do |s|
  s.name           = 'ScoutDepth'
  s.version        = '1.0.0'
  s.summary        = 'ARKit camera view with LiDAR depth for Scout'
  s.description    = 'ARKit camera view with LiDAR depth for Scout'
  s.license        = 'MIT'
  s.author         = ''
  s.homepage       = 'https://docs.expo.dev/modules/'
  s.platforms      = {
    :ios => '16.4'
  }
  s.swift_version  = '5.9'
  s.source         = { git: '' }
  s.static_framework = true

  s.dependency 'ExpoModulesCore'
  s.frameworks = 'ARKit', 'SceneKit', 'CoreImage', 'CoreVideo'

  # Swift/Objective-C compatibility
  s.pod_target_xcconfig = {
    'DEFINES_MODULE' => 'YES'
  }

  s.source_files = "**/*.{h,m,swift}"
end
