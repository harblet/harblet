# Changelog

## [1.3.0](https://github.com/harblet/harblet/compare/v1.2.0...v1.3.0) (2027-01-01)


### Features

* make the sidebar wieder ([d023108](https://github.com/harblet/harblet/commit/d0231081a46ba6880ec6b01e7be9ed03e4724891))

## [1.2.0](https://github.com/harblet/harblet/compare/v1.1.0...v1.2.0) (2026-12-31)


### Features

* restore a PostgreSQL database from an uploaded pg_dump file ([1a8d5c2](https://github.com/harblet/harblet/commit/1a8d5c2832b77e32d077d6bc62dea9266801ae65))

## [1.1.0](https://github.com/harblet/harblet/compare/v1.0.0...v1.1.0) (2026-12-31)


### Features

* get certificates from Let's Encrypt for domains and Harblet itself ([a1d888b](https://github.com/harblet/harblet/commit/a1d888bbfb235bb47d66d69afec7f37108b41d88))

## [1.0.0](https://github.com/harblet/harblet/compare/v0.10.0...v1.0.0) (2026-12-28)


### Features

* flatten the sidebar and turn the admin areas into tabs ([8a2fde6](https://github.com/harblet/harblet/commit/8a2fde6110322e3f71db8c285313b972ef481970))
* open a service on its deployments, beside its addresses, instances and usage ([d25c8a1](https://github.com/harblet/harblet/commit/d25c8a1adcd21cb1eef0da7300f7b094e908d38b))
* put a service's settings and volumes on one page and apply them all on the next deployment ([e7a8e10](https://github.com/harblet/harblet/commit/e7a8e1030400acb6dbcaed8e3be532030ae167e8))
* put every page in one centered frame with harblet.com's theme ([2339715](https://github.com/harblet/harblet/commit/23397152fadbd9c913ccf7f8fcb3b8b15f8868f8))
* put the help in the admin modals under the label, rename "Connect" to "Connect GitLab" and show results in the copy field ([ce31b0a](https://github.com/harblet/harblet/commit/ce31b0afff3dd9fcb7fb98ab167d58070dfa9567))
* put the help in the service creation modals under the label and rename "Install" to "Install template" ([19c1d4b](https://github.com/harblet/harblet/commit/19c1d4b623df120f6767e0f7b7ef9591fa430b85))
* rebuild a service's environment variables and domains on groups and lists, with Save and deploy ([00fa209](https://github.com/harblet/harblet/commit/00fa209f68f30c87f3bf3c5c3176f2724db8723f))
* rebuild the account, general and project settings on form groups with one save bar ([031b6fa](https://github.com/harblet/harblet/commit/031b6fa167a3815973792583929f1b259373108e))
* rebuild the backups pages on groups and lists with one save bar ([4e64763](https://github.com/harblet/harblet/commit/4e64763c170a6f26f34bc32a1c51945a66c8732b))
* show a project's services as a canvas of cards with each service's status ([76ff50a](https://github.com/harblet/harblet/commit/76ff50a5640fe3b63c2193d23a57cc789b8f38f9))
* show a service's logs in a bordered box and a status in its toolbar only when the stream has a problem ([3dcf443](https://github.com/harblet/harblet/commit/3dcf443067f2c502a1f54da903d7283d3d6af7f2))
* show a service's status, source and domain in its header on every tab ([9d74bc9](https://github.com/harblet/harblet/commit/9d74bc9026d7aef1dd58421afeabf871d02a26e3))
* show Git connections and certificates as lists with empty states and error lines ([f0ddb9f](https://github.com/harblet/harblet/commit/f0ddb9f547780debbb5f8a9e9c2d6c9ad6f6fa50))
* show members, invitations and servers as lists with status pills and row actions ([e763032](https://github.com/harblet/harblet/commit/e76303238ecd3bd4f811f8863f166ca391b12c5e))
* show metrics as aligned chart rows and compare servers in one chart per metric ([ea36460](https://github.com/harblet/harblet/commit/ea36460d3a4c10cc8c10c4de8a7e841d87e2f648))
* show projects as a grid of cards with their services and newest deployment ([11c0be7](https://github.com/harblet/harblet/commit/11c0be70abd5d888912f21e1256d126a7e84ef25))
* show the newest deployments beside the servers and projects on the Overview ([24974ec](https://github.com/harblet/harblet/commit/24974ec80370c291e2ae6cd20d6756b279a4a6e5))


### Miscellaneous Chores

* release 1.0.0 ([0d93c73](https://github.com/harblet/harblet/commit/0d93c73a61464f179bd824c670b83a9a31882b1f))

## [0.10.0](https://github.com/harblet/harblet/compare/v0.9.0...v0.10.0) (2026-12-10)


### Features

* add an invite member button to the members page ([aa393ec](https://github.com/harblet/harblet/commit/aa393ec338f853b57806e6a180d9cfd9ed48ed7e))

## [0.9.0](https://github.com/harblet/harblet/compare/v0.8.0...v0.9.0) (2026-12-10)


### Features

* add CPU and memory limits per instance ([930f91d](https://github.com/harblet/harblet/commit/930f91d9912da5d5078b68feb0be66d3b365b737))


### Bug Fixes

* keep update progress from resetting while the page reloads ([c341314](https://github.com/harblet/harblet/commit/c341314d24e8484d41d061f93e935a9cdcfb61d1))

## [0.8.0](https://github.com/harblet/harblet/compare/v0.7.0...v0.8.0) (2026-12-07)


### Features

* show metrics for every instance of a service ([1ae815c](https://github.com/harblet/harblet/commit/1ae815c170b84eb909b94d8bbe0c406d9fdf5afc))


### Bug Fixes

* drop Compose files and email invitations from the login page's text ([530c630](https://github.com/harblet/harblet/commit/530c630118acae4b4c1ab38a56c284417e83b4dc))
* show the saved instance count after switching tabs ([43579c2](https://github.com/harblet/harblet/commit/43579c2fb5ed79cfdbc22bdda894caab7713e9f3))

## [0.7.0](https://github.com/harblet/harblet/compare/v0.6.0...v0.7.0) (2026-11-29)


### Features

* rebuild the service overview and create services without deploying them ([5caa75a](https://github.com/harblet/harblet/commit/5caa75a7e6c43c629432d737aea64735549d9a5d))
* show the server address and each domain's DNS status on the Domains page ([013d6f5](https://github.com/harblet/harblet/commit/013d6f53aa56c2d48377c84659fa31722861a5f2))


### Bug Fixes

* always update to the newest release instead of the one from the last check ([4759fd7](https://github.com/harblet/harblet/commit/4759fd7a232ab1834ce179cd9f3f5a0320b532e7))

## [0.6.0](https://github.com/harblet/harblet/compare/v0.5.0...v0.6.0) (2026-11-28)


### Features

* show a progress dialog while Harblet updates ([83cfb92](https://github.com/harblet/harblet/commit/83cfb92a12b66cc3b53bddba43141e804ddca328))
* show available updates as a card in the sidebar ([c308eaf](https://github.com/harblet/harblet/commit/c308eaf20639c851ff0f1f9bd71efa3bc4ee8978))
* switch the neutral palette to zinc to match our branding ([58c10f8](https://github.com/harblet/harblet/commit/58c10f87d7948828567ed82a2a2d6ab6b4f64b3a))

## [0.5.0](https://github.com/harblet/harblet/compare/v0.4.0...v0.5.0) (2026-11-24)


### Features

* add worker services and detect ports automatically ([fdb29f2](https://github.com/harblet/harblet/commit/fdb29f20029d6da896eb737b8f32a852d19460e0))

## [0.4.0](https://github.com/harblet/harblet/compare/v0.3.0...v0.4.0) (2026-11-23)


### Features

* deploy services on push from GitHub and GitLab ([5529953](https://github.com/harblet/harblet/commit/552995338dad36d65f5e6dd217babd3c5dc44fb6))
* sample metrics every 10 seconds and add a 30-minute range ([5ab0f45](https://github.com/harblet/harblet/commit/5ab0f45189f666fa4c8727fdfcc6dc4731168df2))

## [0.3.0](https://github.com/harblet/harblet/compare/v0.2.0...v0.3.0) (2026-11-22)


### Features

* add metrics history for servers and services ([3a0e25d](https://github.com/harblet/harblet/commit/3a0e25d01dc803f47241de295f7c658baf8a3915))
* display warning when server is not reachable ([2fa1b5f](https://github.com/harblet/harblet/commit/2fa1b5f5cb8b0e7334c6753eca114a131d120f66))

## [0.2.0](https://github.com/harblet/harblet/compare/v0.1.0...v0.2.0) (2026-11-21)


### Features

* add support for postgres 19 ([16dc2f8](https://github.com/harblet/harblet/commit/16dc2f8235b759cffaad0a06d0ef281ba379b9ea))
* show progress and failure reasons during install ([b5ca392](https://github.com/harblet/harblet/commit/b5ca39234dff54ec1180515bfcda1da293677fb1))


### Bug Fixes

* make copy buttons work over plain HTTP ([38430e1](https://github.com/harblet/harblet/commit/38430e1da6e7361b242fb4ea4726c3a6b1b0a5e3))

## 0.1.0 (2026-11-18)


### Features

* initial release ([1abfa32](https://github.com/harblet/harblet/commit/1abfa325f7aa02bdc0a07067a59a66fc4bf05eb8))
