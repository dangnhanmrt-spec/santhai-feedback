import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App.jsx'

class AppBoundary extends React.Component {
  state = {failed:false}
  static getDerivedStateFromError(){return {failed:true}}
  render(){
    if(!this.state.failed)return this.props.children
    return <main className="audit-app" role="alert">
      <h1>Chưa hiển thị được màn hình này</h1>
      <p>Nếu vừa lưu dữ liệu, hãy kiểm tra lịch sử trước khi gửi lại.</p>
      <button className="audit-btn" onClick={()=>window.location.reload()}>Tải lại</button>{' '}
      <button className="audit-btn" onClick={()=>{window.location.hash='overview';window.location.reload()}}>Về Tổng quan</button>
    </main>
  }
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <AppBoundary><App /></AppBoundary>
  </React.StrictMode>,
)
