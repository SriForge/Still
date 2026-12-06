Pod::Spec.new do |s|
  s.name = 'StillAlarm'
  s.version = '1.0.0'
  s.summary = 'Still completion alarms'
  s.description = 'System completion alarms with lock screen Stop controls.'
  s.license = { :type => 'MIT' }
  s.author = 'Still'
  s.homepage = 'https://expo.dev'
  s.platforms = { :ios => '16.4' }
  s.source = { :git => '' }
  s.static_framework = true
  s.dependency 'ExpoModulesCore'
  s.source_files = '**/*.swift'
  s.swift_version = '5.9'
end
