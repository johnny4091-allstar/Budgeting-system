// The few things that change between test builds and the product you sell.
export const config = {
  name: 'Ledgerwren',
  updateRepo: 'johnny4091-allstar/ledgerwren-downloads', // the public repository whose Releases hold the installers; every copy you ship keeps looking here
  buyUrl: '', // your checkout page; the Buy buttons stay hidden until this is set
  supportUrl: 'https://github.com/johnny4091-allstar/ledgerwren-downloads/issues',
  licencePublicKey: { kty: 'EC', crv: 'P-256', x: '06roTf7HDduWpaUKt7SgikEzpSbJ93FKoYJQ4T6e6x8', y: 'hW3jY9TqHnQgDWhcayDuT2JdQ9TLH6JeabwEylw9h3w' },
};
