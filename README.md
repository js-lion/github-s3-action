# github-s3-action

github actions s3 upload

## v2

v2 stores the S3 configuration as an encrypted payload. The workflow supplies
the decryption secret and the file-related inputs.


```yaml
uses: js-lion/github-s3-action@v2.0.0
with:
  secret: ${{ secrets.S3_ACTION_SIGN }}
  local: "./filename" # 本地文件路径
  remote: "Upload file address"      # 上传后的文件路径
```

By default, the action loads `src/secrets.js` at build time and bundles its
encrypted content into `dist/index.js`. An external encrypted file can be
supplied when the S3 configuration is maintained by the calling repository:

```yaml
uses: js-lion/github-s3-action@v2.0.0
with:
  secret: ${{ secrets.S3_ACTION_SIGN }}
  decrypt: "./decrypt.key"
  local: "./filename"
  remote: "Upload file address"
```

When `decrypt` is provided, it takes precedence over the built-in file. The
file must use the same generated CommonJS encrypted format as `src/secrets.js`.
Updating the built-in configuration requires running `npm run build`; updating
an external `decrypt` file does not require rebuilding or releasing the Action.

To create or update the encrypted payload, run the interactive generator from
the project root:

```powershell
node .\encrypt-secrets.js
```

The script prompts for `region`, `bucket`, `host`, `access`, `secret`, and then
`sign`. `sign` becomes the `secret` value supplied in the workflow.
The plaintext values are only used in memory and are not written to a local
configuration file.

Commit the generated `src/secrets.js` and rebuilt `dist/index.js` when using the
built-in configuration. For version-independent updates, use the external
`decrypt` file mode instead.
