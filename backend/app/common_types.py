"""
Birden çok paketin şemalarında kullanılan ortak tipler.

Neden ayrı dosya: projects/schemas.py ile notifications/schemas.py birbirinden tip alıyor
(ProjectListItem → NotificationCounts). Ortak tipler bunlardan birinde dursaydı iki dosya
birbirini import eder ve uygulama açılırken ImportError verirdi.
"""

from typing import Annotated

from pydantic import StringConstraints

# Baştaki/sondaki boşluklar silinir; geriye boş metin kalırsa istek reddedilir (422).
NonEmptyStr = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1)]
