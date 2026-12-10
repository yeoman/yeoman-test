# Changelog

## [12.0.0](https://github.com/yeoman/yeoman-test/compare/v11.8.4...v12.0.0) (2026-12-10)


### ⚠ BREAKING CHANGES

* bump node required to v22 ([#369](https://github.com/yeoman/yeoman-test/issues/369))

### Miscellaneous Chores

* bump node required to v22 ([#369](https://github.com/yeoman/yeoman-test/issues/369)) ([5455c5f](https://github.com/yeoman/yeoman-test/commit/5455c5fb009585244166fe16b10ef60061248c3a))

## [11.8.4](https://github.com/yeoman/yeoman-test/compare/v11.8.3...v11.8.4) (2026-12-10)

### Bug Fixes

- **deps:** downgrade type-fest to 5 to keep Node 20 support ([#367](https://github.com/yeoman/yeoman-test/issues/367)) ([51b4b85](https://github.com/yeoman/yeoman-test/commit/51b4b85f71faaf987bc01b26987647211ea7bcd6))

## [11.8.3](https://github.com/yeoman/yeoman-test/compare/v11.8.2...v11.8.3) (2026-12-10)

### Bug Fixes

- call createEnv on the helpers by default ([#351](https://github.com/yeoman/yeoman-test/issues/351)) ([3b64350](https://github.com/yeoman/yeoman-test/commit/3b643501a54adae6005cf9778cbb627685fd41f2))
- create a context without the generator paths of the result ([#353](https://github.com/yeoman/yeoman-test/issues/353)) ([44203e0](https://github.com/yeoman/yeoman-test/commit/44203e04597e471da7d872538b0d1cd6cd70a462))
- create the generator of createGenerator with a test adapter ([#355](https://github.com/yeoman/yeoman-test/issues/355)) ([f1fd11b](https://github.com/yeoman/yeoman-test/commit/f1fd11bf4c1ebc2d6344b9a41e9246b81bf46312))
- enter the cwd setting when the context is prepared ([#341](https://github.com/yeoman/yeoman-test/issues/341)) ([b9c9dec](https://github.com/yeoman/yeoman-test/commit/b9c9dec048b2be3b3881155bf4507b4068ee21bb))
- fail an object content assertion on a null value ([#356](https://github.com/yeoman/yeoman-test/issues/356)) ([f396c4c](https://github.com/yeoman/yeoman-test/commit/f396c4c4ad07ada24f7ba78ef514a6d2f2a78e62))
- keep the instances of the helper environment options ([#344](https://github.com/yeoman/yeoman-test/issues/344)) ([ab2f7cb](https://github.com/yeoman/yeoman-test/commit/ab2f7cb4f3ff00215f5a48954cab48ad0bbc0f79))
- keep the mocks of each context in its own tracker ([#340](https://github.com/yeoman/yeoman-test/issues/340)) ([d65b3b8](https://github.com/yeoman/yeoman-test/commit/d65b3b8babcc95301b8b2e47dd62deae558d26b6))
- keep the options passed to withOptions unchanged ([#352](https://github.com/yeoman/yeoman-test/issues/352)) ([3f992f8](https://github.com/yeoman/yeoman-test/commit/3f992f879099a8517b6414f2b3593e06ff74bda8))
- keep the paths of a generator replaced by a mocked one ([#343](https://github.com/yeoman/yeoman-test/issues/343)) ([526fd12](https://github.com/yeoman/yeoman-test/commit/526fd12ab4624a952610bcac64bf012086f5ed89))
- match a global regex from the start of the file ([#354](https://github.com/yeoman/yeoman-test/issues/354)) ([5805098](https://github.com/yeoman/yeoman-test/commit/58050984ac86bd132646699138715802f69097db))
- run a context once when it is awaited again ([#345](https://github.com/yeoman/yeoman-test/issues/345)) ([02759e7](https://github.com/yeoman/yeoman-test/commit/02759e727fcbf11541f221f281de0fdc9e8fd3bf))
- stop retrying the inDir callback on its own error ([#346](https://github.com/yeoman/yeoman-test/issues/346)) ([21cd8c4](https://github.com/yeoman/yeoman-test/commit/21cd8c4c767aa2778b465d2208497cedccd769d9))

### Performance Improvements

- build the state snapshot without the contents of the files ([#350](https://github.com/yeoman/yeoman-test/issues/350)) ([abdcc9a](https://github.com/yeoman/yeoman-test/commit/abdcc9a36451898351bbdf2f2160fb4c734864fd))
- create one test adapter per environment ([#349](https://github.com/yeoman/yeoman-test/issues/349)) ([bf5a31a](https://github.com/yeoman/yeoman-test/commit/bf5a31a245fdda6226ec2214f217a4ebc7b3e6cd))

## [11.8.2](https://github.com/yeoman/yeoman-test/compare/v11.8.1...v11.8.2) (2026-09-07)

### Bug Fixes

- cleanup node:test mocks ([#335](https://github.com/yeoman/yeoman-test/issues/335)) ([feb3ac7](https://github.com/yeoman/yeoman-test/commit/feb3ac72927d589bdde93997ea5e7f63c4b6d8cc))

## [11.8.1](https://github.com/yeoman/yeoman-test/compare/v11.8.0...v11.8.1) (2026-09-06)

### Bug Fixes

- loose peer dependencies versions ([#333](https://github.com/yeoman/yeoman-test/issues/333)) ([c9084ea](https://github.com/yeoman/yeoman-test/commit/c9084ea0b7631925811ce29c2a171353bc2872c2))

## [11.8.0](https://github.com/yeoman/yeoman-test/compare/v11.7.0...v11.8.0) (2026-09-06)

### Features

- alllow yeoman-environment v7 ([#331](https://github.com/yeoman/yeoman-test/issues/331)) ([58ab453](https://github.com/yeoman/yeoman-test/commit/58ab453e6345e9a1a0b49d53d19aa3979363a8be))

## [11.7.0](https://github.com/yeoman/yeoman-test/compare/v11.6.0...v11.7.0) (2026-09-02)

### Features

- accept @yeoman/adapter v5 and mem-fs v6 ([#329](https://github.com/yeoman/yeoman-test/issues/329)) ([a42c4c3](https://github.com/yeoman/yeoman-test/commit/a42c4c30d2610479375afa5c07fcac9dc957ec11))

## [11.6.0](https://github.com/yeoman/yeoman-test/compare/v11.5.3...v11.6.0) (2026-06-12)

### Features

- improve result generics ([#321](https://github.com/yeoman/yeoman-test/issues/321)) ([f61e817](https://github.com/yeoman/yeoman-test/commit/f61e8175f3b11292db8bf2fa6de6bdd3dfd59f12))

## [11.5.3](https://github.com/yeoman/yeoman-test/compare/v11.5.2...v11.5.3) (2026-06-09)

### Bug Fixes

- adjust mockedGenerators types ([#318](https://github.com/yeoman/yeoman-test/issues/318)) ([833f8d2](https://github.com/yeoman/yeoman-test/commit/833f8d2f8f0b9c1e4878ca2701f3db867e47ea57))
- async callbacks are allowed in withEnvironment ([#319](https://github.com/yeoman/yeoman-test/issues/319)) ([0481576](https://github.com/yeoman/yeoman-test/commit/0481576af72ac4602c972e1e0e17a9e6b8d52c92))

## [11.5.2](https://github.com/yeoman/yeoman-test/compare/v11.5.1...v11.5.2) (2026-05-07)

### Bug Fixes

- improve types ([#308](https://github.com/yeoman/yeoman-test/issues/308)) ([7f54eda](https://github.com/yeoman/yeoman-test/commit/7f54eda1f0b7fce9fda1aa124c7af3e77ca8a570))

## [11.5.1](https://github.com/yeoman/yeoman-test/compare/v11.5.0...v11.5.1) (2026-05-06)

### Bug Fixes

- fix utilities types ([#309](https://github.com/yeoman/yeoman-test/issues/309)) ([298532d](https://github.com/yeoman/yeoman-test/commit/298532dd6c3221216817744ded8923fed4b9cae6))

## [11.5.0](https://github.com/yeoman/yeoman-test/compare/v11.4.2...v11.5.0) (2026-05-06)

### Features

- add factory to createHelpers ([#306](https://github.com/yeoman/yeoman-test/issues/306)) ([00e721f](https://github.com/yeoman/yeoman-test/commit/00e721f7211ebfa3601acc5a36b8fd83e704efc2))

## [11.4.2](https://github.com/yeoman/yeoman-test/compare/v11.4.1...v11.4.2) (2026-04-30)

### Bug Fixes

- always convert file:// url to file path ([#304](https://github.com/yeoman/yeoman-test/issues/304)) ([c405978](https://github.com/yeoman/yeoman-test/commit/c4059783718beb300af0e979a9c0d1baa8ff5d6f))

## [11.4.1](https://github.com/yeoman/yeoman-test/compare/v11.4.0...v11.4.1) (2026-04-30)

### Bug Fixes

- convert url to filepath if needed ([#300](https://github.com/yeoman/yeoman-test/issues/300)) ([c14efcb](https://github.com/yeoman/yeoman-test/commit/c14efcbfabab47b36e594d1b05342bc7c9f790b5))
- enable some tsconfig options ([#302](https://github.com/yeoman/yeoman-test/issues/302)) ([5393d08](https://github.com/yeoman/yeoman-test/commit/5393d0820a85d17897d16e13955486753158fb66))
- try to use yeoman-environment and yeoman-generator types ([#301](https://github.com/yeoman/yeoman-test/issues/301)) ([27015c2](https://github.com/yeoman/yeoman-test/commit/27015c28396f29b0eb4609252d6c87d65eba686f))

## [11.4.0](https://github.com/yeoman/yeoman-test/compare/v11.3.1...v11.4.0) (2026-04-30)

### Features

- add defaultGenerator and runDefault helpers ([#297](https://github.com/yeoman/yeoman-test/issues/297)) ([36bd48d](https://github.com/yeoman/yeoman-test/commit/36bd48df778c51518d840506ea4416977856ff13))
- add support to resolve relative generators by setting importMeta ([#299](https://github.com/yeoman/yeoman-test/issues/299)) ([f86f0e5](https://github.com/yeoman/yeoman-test/commit/f86f0e56257a65f8ee38d63d73ffbba8382fa868))
- add type to createHelpers options ([#296](https://github.com/yeoman/yeoman-test/issues/296)) ([65769dd](https://github.com/yeoman/yeoman-test/commit/65769dddf84c35a48c92b0658a65d60b66162b29))
- add typedResult ([#294](https://github.com/yeoman/yeoman-test/issues/294)) ([7b9746c](https://github.com/yeoman/yeoman-test/commit/7b9746c0415efbc0ec467d7db5ac664dcc63c14e))
