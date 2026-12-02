# @rowel/bridle-plugin

[Rowel](https://github.com/0x5446/rowel) is a native iPhone app for the
DeepSeek Harness. This package runs its Mac companion, Bridle, inside dsh, so
the phone can see your conversations and answer the permission requests dsh
stops on — end to end encrypted between the phone and this Mac.

```sh
dsh plugin add @rowel/bridle-plugin    # needs dsh 0.2 or later, and pnpm
# restart dsh, then pair a phone:
npx @rowel/bridle pair
```

Get the app on the [App Store](https://apps.apple.com/app/id6807263060), tap
*Connect a Mac* and scan the code.

If you ran `bridle plugin install` before (the install-script way), run
`bridle plugin uninstall` first. Both add the same plugin to dsh, only one of
them runs, and the entry `bridle plugin install` wrote is the one that wins —
so this package would sit there unused.

How it works, what the relay can and cannot see, and how to run your own:
[github.com/0x5446/rowel](https://github.com/0x5446/rowel).
