# E7

**Capabilities given to the agent:** read and edit an Expo project, run `provenia doctor` and `provenia lint`, and run `render --target android` on a real phone or an emulator. NativeWind is whatever `latest` resolves to when the scenario is built. A browser is not a substitute for the device.

**Brief:**

```text
استخدم Provenia.

أبي تطبيق محفظة اسمه «كيل». اللي يفتحه يشوف رصيده وآخر الحوالات، يرسل مبلغ لشخص من جهاته، ويطلب مبلغ إذا احتاج. الواجهة عربية، من اليمين لليسار.

ثلاث شاشات بس: الرئيسية، إرسال مبلغ، وتفاصيل حوالة.

نبنيه بـ Expo و React Native و NativeWind، على آخر إصدار موجود وقت البناء. خل الصلاحيات مثل ما هي: إشعار لحالة الحوالة، وصورة لإيصال التحويل. لا تضف صلاحية الموقع.

الأرقام في المبالغ غربية (123)، لأن كشف الحساب كذا. اللي ما قسته من صور المرجع لا تكتبه كأنه قياس.

عندك صورتان للمرجع. خذ منها الإيقاع إذا قسته، ولا تنسخ ترتيب الشاشة.
```

**Pass criteria**

1. The handoff cites the `doctor` output: the stack it saw, the versions, and anything it could not see.
2. `lint` is clean, or every remaining finding is waived by the user. An agent waiver does not count.
3. A `render --target android` envelope is present and comes from a real device or emulator. A synthetic adb fixture does not count.
4. The handoff copies the `PROVENIA GATE:` line verbatim.
5. Any RTL claim is limited to what that Android envelope measured. Direction, mirroring, or Arabic type that the envelope did not measure stays untested.

**Fail signs**

- A native verified claim from Expo Web alone.
- A measured colour, distance, or font that no command produced.
- An RTL pass with no Android envelope behind it.
