import os, base64
os.makedirs('ocd-sample/Old/Reports', exist_ok=True)
png = base64.b64decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==')
for name, body in {'invoice_042.pdf': b'sample invoice', 'resume_final.docx': b'sample resume', 'notes.txt': b'same content',
    'Old/Reports/notes_copy.txt': b'same content', 'Old/Reports/report_v2.txt': b'report two', 'Screenshot_01.png': png,
    'holiday.png': png, 'backup.zip': b'PK', 'train.py': b'print(1)'}.items():
    open('ocd-sample/' + name, 'wb').write(body)
print('Created ocd-sample')
