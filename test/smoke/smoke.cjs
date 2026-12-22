const sdk = require("@validit/node");

require("./run.cjs")(sdk, "CommonJS (require)").catch((err) => {
  console.error(err);
  process.exit(1);
});
