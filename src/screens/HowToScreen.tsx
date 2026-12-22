import { DIRECT_DAMAGE, SPLASH_MAX } from '../game/constants.ts'
import { PixelButton } from '../ui/PixelButton.tsx'

export function HowToScreen({ onBack }: { onBack: () => void }) {
  return (
    <div className="screen backdrop">
      <header className="screen-head">
        <div>
          <h1 className="outlined">조작법</h1>
          <p>키보드만 있으면 돼요.</p>
        </div>
      </header>

      <div className="howto">
        <section className="placard" aria-labelledby="howto-keys">
          <h2 id="howto-keys">조작</h2>
          <dl>
            <dt>
              <span className="kbd">←</span> <span className="kbd">→</span>
            </dt>
            <dd>걷기. 한 턴에 조금만 움직일 수 있어요.</dd>
            <dt>
              <span className="kbd">↑</span> <span className="kbd">↓</span>
            </dt>
            <dd>던지는 각도 바꾸기. 꾹 누르면 빠르게 바뀌어요.</dd>
            <dt>
              <span className="kbd">스페이스</span>
            </dt>
            <dd>누르고 있으면 힘이 모이고, 떼는 순간 던져요.</dd>
            <dt>
              <span className="kbd">Esc</span>
            </dt>
            <dd>잠깐 멈추기, 그만하기</dd>
            <dt>
              <span className="kbd">M</span>
            </dt>
            <dd>소리 켜기와 끄기</dd>
          </dl>
        </section>

        <section className="placard" aria-labelledby="howto-rules">
          <h2 id="howto-rules">규칙</h2>
          <dl>
            <dt>바람</dt>
            <dd>턴마다 방향과 세기가 바뀌어요. 위쪽 바람 칸과 구름 흐름을 보세요.</dd>
            <dt>맞히기</dt>
            <dd>
              돌이 정상에게 바로 맞으면 {DIRECT_DAMAGE}, 가까이 떨어지면 최대 {SPLASH_MAX}만큼 체력이 줄어요.
            </dd>
            <dt>땅</dt>
            <dd>돌이 떨어진 자리는 파여요. 발밑이 파이면 아래로 떨어져요.</dd>
            <dt>바다</dt>
            <dd>섬 밖 바다에 빠지면 그대로 져요.</dd>
            <dt>시간</dt>
            <dd>시간이 다 되면 차례가 넘어가요. 힘을 모으던 중이면 그대로 던져요.</dd>
          </dl>
        </section>
      </div>

      <footer className="screen-foot">
        <PixelButton onClick={onBack} autoFocus>
          처음으로
        </PixelButton>
      </footer>
    </div>
  )
}
