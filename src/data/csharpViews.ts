import type { CSharpProjectFile } from '../types';

export const CSHARP_VIEW_FILES: CSharpProjectFile[] = [
  {
    path: 'Views/DashboardWindow.xaml',
    folder: 'Views',
    name: 'DashboardWindow.xaml',
    language: 'xml',
    description: 'Professional 1180x800 WPF workstation dashboard matching the CorePulse web app: deep-navy sidebar rail, 4-column hero KPI strip, live rolling history chart, Sensors table with CSV export, Overlay designer, System Info, and Settings.',
    content: `<Window x:Class="CorePulse.Views.DashboardWindow"
        xmlns="http://schemas.microsoft.com/winfx/2006/xaml/presentation"
        xmlns:x="http://schemas.microsoft.com/winfx/2006/xaml"
        Title="CorePulse"
        Icon="/CorePulse;component/Assets/CorePulse.ico"
        Width="1180"
        Height="800"
        MinWidth="920"
        MinHeight="640"
        WindowStyle="None"
        AllowsTransparency="True"
        Background="Transparent"
        ResizeMode="CanResizeWithGrip">

    <Window.Resources>
        <!-- Smooth Circular Window Control Dots -->
        <Style x:Key="WindowDot" TargetType="Button">
            <Setter Property="Width" Value="14"/>
            <Setter Property="Height" Value="14"/>
            <Setter Property="Cursor" Value="Hand"/>
            <Setter Property="Margin" Value="4,0"/>
            <Setter Property="BorderThickness" Value="0"/>
            <Setter Property="Template">
                <Setter.Value>
                    <ControlTemplate TargetType="Button">
                        <Border x:Name="dot" CornerRadius="7" Background="{TemplateBinding Background}"/>
                        <ControlTemplate.Triggers>
                            <Trigger Property="IsMouseOver" Value="True">
                                <Setter TargetName="dot" Property="Opacity" Value="0.82"/>
                            </Trigger>
                            <Trigger Property="IsPressed" Value="True">
                                <Setter TargetName="dot" Property="Opacity" Value="0.65"/>
                            </Trigger>
                        </ControlTemplate.Triggers>
                    </ControlTemplate>
                </Setter.Value>
            </Setter>
        </Style>

        <!-- Sidebar Navigation Item -->
        <Style x:Key="SidebarNavBtn" TargetType="Button">
            <Setter Property="Foreground" Value="#9FB2C8"/>
            <Setter Property="Background" Value="Transparent"/>
            <Setter Property="Padding" Value="14,10"/>
            <Setter Property="Margin" Value="0,0,0,4"/>
            <Setter Property="FontSize" Value="13"/>
            <Setter Property="FontWeight" Value="SemiBold"/>
            <Setter Property="HorizontalContentAlignment" Value="Left"/>
            <Setter Property="Cursor" Value="Hand"/>
            <Setter Property="BorderThickness" Value="0"/>
            <Setter Property="Template">
                <Setter.Value>
                    <ControlTemplate TargetType="Button">
                        <Border x:Name="bg" CornerRadius="8" Background="{TemplateBinding Background}" Padding="{TemplateBinding Padding}">
                            <ContentPresenter HorizontalAlignment="Left" VerticalAlignment="Center"/>
                        </Border>
                        <ControlTemplate.Triggers>
                            <Trigger Property="IsMouseOver" Value="True">
                                <Setter Property="Foreground" Value="White"/>
                            </Trigger>
                        </ControlTemplate.Triggers>
                    </ControlTemplate>
                </Setter.Value>
            </Setter>
        </Style>

        <!-- Primary & Secondary Flat Rounded Buttons -->
        <Style x:Key="PrimaryBtn" TargetType="Button">
            <Setter Property="Background" Value="#0E1D30"/>
            <Setter Property="Foreground" Value="White"/>
            <Setter Property="FontSize" Value="12"/>
            <Setter Property="FontWeight" Value="SemiBold"/>
            <Setter Property="Padding" Value="14,7"/>
            <Setter Property="Cursor" Value="Hand"/>
            <Setter Property="BorderThickness" Value="0"/>
            <Setter Property="Template">
                <Setter.Value>
                    <ControlTemplate TargetType="Button">
                        <Border x:Name="bg" CornerRadius="8" Background="{TemplateBinding Background}" Padding="{TemplateBinding Padding}">
                            <ContentPresenter HorizontalAlignment="Center" VerticalAlignment="Center"/>
                        </Border>
                        <ControlTemplate.Triggers>
                            <Trigger Property="IsMouseOver" Value="True">
                                <Setter TargetName="bg" Property="Opacity" Value="0.88"/>
                            </Trigger>
                        </ControlTemplate.Triggers>
                    </ControlTemplate>
                </Setter.Value>
            </Setter>
        </Style>

        <Style x:Key="SecondaryBtn" TargetType="Button">
            <Setter Property="Background" Value="White"/>
            <Setter Property="Foreground" Value="#0E1D30"/>
            <Setter Property="BorderBrush" Value="#D4DCE6"/>
            <Setter Property="BorderThickness" Value="1"/>
            <Setter Property="FontSize" Value="12"/>
            <Setter Property="FontWeight" Value="SemiBold"/>
            <Setter Property="Padding" Value="12,6"/>
            <Setter Property="Cursor" Value="Hand"/>
            <Setter Property="Template">
                <Setter.Value>
                    <ControlTemplate TargetType="Button">
                        <Border x:Name="bg" CornerRadius="8" Background="{TemplateBinding Background}"
                                BorderBrush="{TemplateBinding BorderBrush}" BorderThickness="{TemplateBinding BorderThickness}"
                                Padding="{TemplateBinding Padding}">
                            <ContentPresenter HorizontalAlignment="Center" VerticalAlignment="Center"/>
                        </Border>
                        <ControlTemplate.Triggers>
                            <Trigger Property="IsMouseOver" Value="True">
                                <Setter TargetName="bg" Property="Background" Value="#F1F5F9"/>
                            </Trigger>
                        </ControlTemplate.Triggers>
                    </ControlTemplate>
                </Setter.Value>
            </Setter>
        </Style>

        <!-- Toggle Pill CheckBox for Overlay Items (WPF net472 safe Foreground inheritance) -->
        <Style x:Key="MetricPill" TargetType="CheckBox">
            <Setter Property="Cursor" Value="Hand"/>
            <Setter Property="Margin" Value="0,0,7,7"/>
            <Setter Property="FontSize" Value="11.5"/>
            <Setter Property="FontWeight" Value="SemiBold"/>
            <Setter Property="Foreground" Value="#475569"/>
            <Setter Property="Template">
                <Setter.Value>
                    <ControlTemplate TargetType="CheckBox">
                        <Border x:Name="pill" CornerRadius="7" Padding="11,6" Background="White"
                                BorderBrush="#D4DCE6" BorderThickness="1">
                            <StackPanel Orientation="Horizontal" VerticalAlignment="Center">
                                <TextBlock x:Name="glyph" Text="+" FontWeight="Bold" Foreground="#64748B" Margin="0,0,5,0"/>
                                <ContentPresenter VerticalAlignment="Center"/>
                            </StackPanel>
                        </Border>
                        <ControlTemplate.Triggers>
                            <Trigger Property="IsChecked" Value="True">
                                <Setter TargetName="pill" Property="Background" Value="#0E1D30"/>
                                <Setter TargetName="pill" Property="BorderBrush" Value="#0E1D30"/>
                                <Setter TargetName="glyph" Property="Text" Value="×"/>
                                <Setter TargetName="glyph" Property="Foreground" Value="#93C5FD"/>
                            </Trigger>
                            <Trigger Property="IsMouseOver" Value="True">
                                <Setter TargetName="pill" Property="Opacity" Value="0.88"/>
                            </Trigger>
                        </ControlTemplate.Triggers>
                    </ControlTemplate>
                </Setter.Value>
            </Setter>
            <Style.Triggers>
                <Trigger Property="IsChecked" Value="True">
                    <Setter Property="Foreground" Value="White"/>
                </Trigger>
            </Style.Triggers>
        </Style>

        <!-- Segmented Pill Button -->
        <Style x:Key="SegmentBtn" TargetType="Button">
            <Setter Property="Background" Value="Transparent"/>
            <Setter Property="Foreground" Value="#5B6B7F"/>
            <Setter Property="FontSize" Value="11.5"/>
            <Setter Property="FontWeight" Value="SemiBold"/>
            <Setter Property="Padding" Value="11,5"/>
            <Setter Property="Cursor" Value="Hand"/>
            <Setter Property="BorderThickness" Value="0"/>
            <Setter Property="Template">
                <Setter.Value>
                    <ControlTemplate TargetType="Button">
                        <Border x:Name="bg" CornerRadius="6" Background="{TemplateBinding Background}" Padding="{TemplateBinding Padding}">
                            <ContentPresenter HorizontalAlignment="Center" VerticalAlignment="Center"/>
                        </Border>
                        <ControlTemplate.Triggers>
                            <Trigger Property="IsMouseOver" Value="True">
                                <Setter TargetName="bg" Property="Opacity" Value="0.86"/>
                            </Trigger>
                        </ControlTemplate.Triggers>
                    </ControlTemplate>
                </Setter.Value>
            </Setter>
        </Style>

        <!-- Color Swatch Dot -->
        <Style x:Key="SwatchDot" TargetType="Button">
            <Setter Property="Width" Value="24"/>
            <Setter Property="Height" Value="24"/>
            <Setter Property="Margin" Value="0,0,7,0"/>
            <Setter Property="Cursor" Value="Hand"/>
            <Setter Property="BorderThickness" Value="0"/>
            <Setter Property="Template">
                <Setter.Value>
                    <ControlTemplate TargetType="Button">
                        <Border CornerRadius="12" Background="{TemplateBinding Background}"
                                BorderBrush="#CBD5E1" BorderThickness="1.5"/>
                    </ControlTemplate>
                </Setter.Value>
            </Setter>
        </Style>
    </Window.Resources>

    <Border CornerRadius="16" Background="#F4F6FA" BorderBrush="#D5DFEA" BorderThickness="1" Margin="12">
        <Border.Effect>
            <DropShadowEffect BlurRadius="28" ShadowDepth="10" Opacity="0.22" Color="#0E1D30"/>
        </Border.Effect>

        <Grid>
            <Grid.ColumnDefinitions>
                <ColumnDefinition Width="220"/>
                <ColumnDefinition Width="*"/>
            </Grid.ColumnDefinitions>

            <!-- Deep Navy Left Sidebar Rail -->
            <Border Grid.Column="0" Background="#0E1D30" CornerRadius="15,0,0,15" MouseLeftButtonDown="TitleBar_MouseLeftButtonDown">
                <DockPanel>
                    <!-- Brand Header -->
                    <Border DockPanel.Dock="Top" Height="64" Padding="18,0" BorderBrush="#1C314A" BorderThickness="0,0,0,1">
                        <StackPanel Orientation="Horizontal" VerticalAlignment="Center">
                            <Image Source="/CorePulse;component/Assets/CorePulse.png" Width="32" Height="32"
                                   RenderOptions.BitmapScalingMode="HighQuality" Margin="0,0,11,0"/>
                            <TextBlock Text="CorePulse" Foreground="White" FontWeight="Bold" FontSize="17" VerticalAlignment="Center"/>
                        </StackPanel>
                    </Border>

                    <!-- Bottom Actions -->
                    <Border DockPanel.Dock="Bottom" Padding="14,16" BorderBrush="#1C314A" BorderThickness="0,1,0,0">
                        <StackPanel>
                            <Button x:Name="SidebarOverlayBtn" Style="{StaticResource PrimaryBtn}" Background="#1652A8"
                                    Content="Show Overlay" Click="ToggleOverlay_Click" Margin="0,0,0,8" Padding="12,9"/>
                            <Button Style="{StaticResource PrimaryBtn}" Background="#1A2D45" Foreground="#CBD5E1"
                                    Content="↻  Reset Stats" Click="ResetStats_Click" Padding="12,8"/>
                            <TextBlock Text="Portable Windows 7–11 monitor" FontSize="10.5" Foreground="#6E86A3"
                                       HorizontalAlignment="Center" Margin="0,10,0,0"/>
                        </StackPanel>
                    </Border>

                    <!-- Primary Nav Links -->
                    <StackPanel Margin="12,16,12,12">
                        <Button x:Name="NavMonitorBtn" Style="{StaticResource SidebarNavBtn}" Content="Monitor"
                                Background="#1D3554" Foreground="White" Click="ShowMonitorTab_Click"/>
                        <Button x:Name="NavSensorsBtn" Style="{StaticResource SidebarNavBtn}" Content="Sensors &amp; Log"
                                Click="ShowSensorsTab_Click"/>
                        <Button x:Name="NavOverlayBtn" Style="{StaticResource SidebarNavBtn}" Content="Overlay"
                                Click="ShowOverlayTab_Click"/>
                        <Button x:Name="NavSysInfoBtn" Style="{StaticResource SidebarNavBtn}" Content="System Info"
                                Click="ShowSysInfoTab_Click"/>
                        <Button x:Name="NavSettingsBtn" Style="{StaticResource SidebarNavBtn}" Content="Settings"
                                Click="ShowSettingsTab_Click"/>
                    </StackPanel>
                </DockPanel>
            </Border>

            <!-- Right Content Workspace -->
            <Grid Grid.Column="1">
                <Grid.RowDefinitions>
                    <RowDefinition Height="64"/>
                    <RowDefinition Height="Auto"/>
                    <RowDefinition Height="*"/>
                </Grid.RowDefinitions>

                <!-- Top White Workspace Toolbar -->
                <Border Grid.Row="0" Background="White" CornerRadius="0,15,0,0" BorderBrush="#DCE3EC" BorderThickness="0,0,0,1"
                        Padding="24,0" MouseLeftButtonDown="TitleBar_MouseLeftButtonDown">
                    <DockPanel VerticalAlignment="Center">
                        <StackPanel DockPanel.Dock="Right" Orientation="Horizontal" VerticalAlignment="Center">
                            <Button Style="{StaticResource SecondaryBtn}" Content="Export CSV" Click="ExportCsv_Click"
                                    Padding="12,5" Margin="0,0,14,0"/>
                            <Button Style="{StaticResource WindowDot}" Background="#E5AD34" Click="Minimize_Click" ToolTip="Minimize"/>
                            <Button Style="{StaticResource WindowDot}" Background="#319062" Click="ToggleOverlay_Click" ToolTip="Toggle Floating Overlay"/>
                            <Button Style="{StaticResource WindowDot}" Background="#C93B32" Click="Close_Click" ToolTip="Hide to System Tray"/>
                        </StackPanel>

                        <StackPanel VerticalAlignment="Center">
                            <TextBlock x:Name="HeaderTitleText" Text="Monitor" FontSize="18" FontWeight="Bold" Foreground="#0E1D30"/>
                            <TextBlock x:Name="HeaderSubText" Text="Detecting hardware sensors..." FontSize="11.5" Foreground="#64748B"/>
                        </StackPanel>
                    </DockPanel>
                </Border>

                <!-- Elevation / PawnIO Diagnostic Banner -->
                <Border x:Name="ElevationBanner" Grid.Row="1" Background="#FEF3C7" BorderBrush="#F59E0B"
                        BorderThickness="0,0,0,1" Padding="20,10" Visibility="Collapsed">
                    <DockPanel>
                        <StackPanel DockPanel.Dock="Right" Orientation="Horizontal" VerticalAlignment="Center" Margin="12,0,0,0">
                            <Button x:Name="InstallPawnIoBtn" Style="{StaticResource PrimaryBtn}" Content="Install PawnIO"
                                    Background="#D97706" Click="InstallPawnIo_Click" Margin="0,0,6,0" Visibility="Collapsed"/>
                            <Button x:Name="CopyDebugBtn" Style="{StaticResource SecondaryBtn}" Content="Copy Sensor Log"
                                    Click="CopyDebug_Click" Margin="0,0,6,0"/>
                            <Button x:Name="ElevateBtn" Style="{StaticResource PrimaryBtn}" Content="Restart as Administrator"
                                    Click="Elevate_Click"/>
                        </StackPanel>
                        <TextBlock x:Name="DiagnosticText"
                                   Text="Standard user mode: some CPU MSR and PawnIO sensors are unavailable."
                                   Foreground="#92400E" TextWrapping="Wrap" VerticalAlignment="Center"
                                   FontSize="12" FontWeight="Medium"/>
                    </DockPanel>
                </Border>

                <!-- ================= MONITOR TAB ================= -->
                <ScrollViewer x:Name="MonitorPanel" Grid.Row="2" Padding="24,20" VerticalScrollBarVisibility="Auto">
                    <StackPanel>
                        <!-- 4-Column Hero KPI Strip -->
                        <Grid Margin="0,0,0,16">
                            <Grid.ColumnDefinitions>
                                <ColumnDefinition Width="*"/>
                                <ColumnDefinition Width="12"/>
                                <ColumnDefinition Width="*"/>
                                <ColumnDefinition Width="12"/>
                                <ColumnDefinition Width="*"/>
                                <ColumnDefinition Width="12"/>
                                <ColumnDefinition Width="*"/>
                            </Grid.ColumnDefinitions>

                            <!-- KPI 1: CPU Package -->
                            <Border Grid.Column="0" Background="White" CornerRadius="12" BorderBrush="#DCE3EC" BorderThickness="1" Padding="18,15">
                                <StackPanel>
                                    <DockPanel>
                                        <TextBlock x:Name="KpiCpuStatusText" DockPanel.Dock="Right" Text="Nominal" FontSize="11" FontWeight="SemiBold" Foreground="#1F7A4C"/>
                                        <TextBlock Text="CPU Package" FontSize="11.5" FontWeight="SemiBold" Foreground="#5B6B7F"/>
                                    </DockPanel>
                                    <TextBlock x:Name="PkgTempText" Text="--" FontFamily="Consolas" FontSize="29" FontWeight="Bold"
                                               Foreground="#0E1D30" Margin="0,6,0,2"/>
                                    <TextBlock x:Name="TjMaxSubText" Text="Thermal ceiling" FontFamily="Consolas" FontSize="11" Foreground="#64748B"/>
                                </StackPanel>
                            </Border>

                            <!-- KPI 2: CPU Utilization -->
                            <Border Grid.Column="2" Background="White" CornerRadius="12" BorderBrush="#DCE3EC" BorderThickness="1" Padding="18,15">
                                <StackPanel>
                                    <DockPanel>
                                        <TextBlock x:Name="CpuClockText" DockPanel.Dock="Right" Text="-- GHz" FontFamily="Consolas" FontSize="11" FontWeight="Bold" Foreground="#0B3F7A"/>
                                        <TextBlock Text="CPU Utilization" FontSize="11.5" FontWeight="SemiBold" Foreground="#5B6B7F"/>
                                    </DockPanel>
                                    <TextBlock x:Name="LoadText" Text="--" FontFamily="Consolas" FontSize="29" FontWeight="Bold"
                                               Foreground="#0E1D30" Margin="0,6,0,6"/>
                                    <Border Height="5" CornerRadius="2.5" Background="#E8EEF5">
                                        <Grid x:Name="LoadBarGrid">
                                            <Grid.ColumnDefinitions>
                                                <ColumnDefinition x:Name="LoadBarFillCol" Width="0.05*"/>
                                                <ColumnDefinition x:Name="LoadBarRestCol" Width="0.95*"/>
                                            </Grid.ColumnDefinitions>
                                            <Border Grid.Column="0" CornerRadius="2.5" Background="#0B3F7A"/>
                                        </Grid>
                                    </Border>
                                </StackPanel>
                            </Border>

                            <!-- KPI 3: Package Power -->
                            <Border Grid.Column="4" Background="White" CornerRadius="12" BorderBrush="#DCE3EC" BorderThickness="1" Padding="18,15">
                                <StackPanel>
                                    <DockPanel>
                                        <TextBlock x:Name="PowerSubText" DockPanel.Dock="Right" Text="RAPL" FontFamily="Consolas" FontSize="11" Foreground="#64748B"/>
                                        <TextBlock Text="Package Power" FontSize="11.5" FontWeight="SemiBold" Foreground="#5B6B7F"/>
                                    </DockPanel>
                                    <TextBlock x:Name="PowerText" Text="--" FontFamily="Consolas" FontSize="29" FontWeight="Bold"
                                               Foreground="#0E1D30" Margin="0,6,0,6"/>
                                    <Border Height="5" CornerRadius="2.5" Background="#E8EEF5">
                                        <Grid>
                                            <Grid.ColumnDefinitions>
                                                <ColumnDefinition x:Name="PowerBarFillCol" Width="0.05*"/>
                                                <ColumnDefinition x:Name="PowerBarRestCol" Width="0.95*"/>
                                            </Grid.ColumnDefinitions>
                                            <Border Grid.Column="0" CornerRadius="2.5" Background="#B45309"/>
                                        </Grid>
                                    </Border>
                                </StackPanel>
                            </Border>

                            <!-- KPI 4: Primary GPU / RAM -->
                            <Border Grid.Column="6" Background="White" CornerRadius="12" BorderBrush="#DCE3EC" BorderThickness="1" Padding="18,15">
                                <StackPanel>
                                    <DockPanel>
                                        <TextBlock x:Name="KpiFourthBadge" DockPanel.Dock="Right" Text="--" FontFamily="Consolas" FontSize="11" Foreground="#64748B"/>
                                        <TextBlock x:Name="KpiFourthTitle" Text="Graphics" FontSize="11.5" FontWeight="SemiBold" Foreground="#5B6B7F"/>
                                    </DockPanel>
                                    <TextBlock x:Name="KpiFourthValue" Text="--" FontFamily="Consolas" FontSize="29" FontWeight="Bold"
                                               Foreground="#0E1D30" Margin="0,6,0,2"/>
                                    <TextBlock x:Name="KpiFourthSub" Text="Waiting for adapter..." FontFamily="Consolas" FontSize="11" Foreground="#64748B" TextTrimming="CharacterEllipsis"/>
                                </StackPanel>
                            </Border>
                        </Grid>

                        <!-- Live Rolling Telemetry History Chart -->
                        <Border Background="White" CornerRadius="12" BorderBrush="#DCE3EC" BorderThickness="1" Padding="18,16" Margin="0,0,0,18">
                            <StackPanel>
                                <DockPanel Margin="0,0,0,12">
                                    <Border DockPanel.Dock="Right" CornerRadius="8" Background="#E9EEF5" Padding="3">
                                        <StackPanel Orientation="Horizontal">
                                            <Button x:Name="ChartCpuTempBtn" Style="{StaticResource SegmentBtn}" Content="CPU Temp"
                                                    Background="White" Foreground="#0E1D30" Click="ChartCpuTemp_Click"/>
                                            <Button x:Name="ChartCpuLoadBtn" Style="{StaticResource SegmentBtn}" Content="CPU Load"
                                                    Click="ChartCpuLoad_Click"/>
                                            <Button x:Name="ChartPowerBtn" Style="{StaticResource SegmentBtn}" Content="Power (W)"
                                                    Click="ChartPower_Click"/>
                                            <Button x:Name="ChartGpuTempBtn" Style="{StaticResource SegmentBtn}" Content="GPU Temp"
                                                    Click="ChartGpuTemp_Click"/>
                                        </StackPanel>
                                    </Border>
                                    <StackPanel>
                                        <TextBlock Text="Live Telemetry History" FontSize="14.5" FontWeight="Bold" Foreground="#0E1D30"/>
                                        <TextBlock x:Name="ChartSummaryText" Text="Collecting rolling sensor samples..." FontFamily="Consolas"
                                                   FontSize="11" Foreground="#64748B" Margin="0,2,0,0"/>
                                    </StackPanel>
                                </DockPanel>

                                <Canvas x:Name="TelemetryCanvas" Height="175" Background="#FCFDFE" ClipToBounds="True"
                                        SizeChanged="TelemetryCanvas_SizeChanged"/>
                            </StackPanel>
                        </Border>

                        <!-- Per-Core Thermals Section Header + Hybrid Filter -->
                        <DockPanel Margin="0,0,0,10">
                            <Border x:Name="CoreFilterBar" DockPanel.Dock="Right" CornerRadius="8" Background="#E4EAF1" Padding="3" Visibility="Collapsed">
                                <StackPanel Orientation="Horizontal">
                                    <Button x:Name="FilterAllBtn" Style="{StaticResource SegmentBtn}" Content="All"
                                            Background="White" Foreground="#0E1D30" Click="FilterAll_Click"/>
                                    <Button x:Name="FilterPBtn" Style="{StaticResource SegmentBtn}" Content="P-Cores"
                                            Click="FilterP_Click"/>
                                    <Button x:Name="FilterEBtn" Style="{StaticResource SegmentBtn}" Content="E-Cores"
                                            Click="FilterE_Click"/>
                                </StackPanel>
                            </Border>
                            <StackPanel>
                                <TextBlock Text="Per-Core Temperatures &amp; Clocks" FontSize="14.5" FontWeight="Bold" Foreground="#0E1D30"/>
                                <TextBlock x:Name="CpuSubText" Text="Scanning individual CPU cores..." FontSize="11.5" Foreground="#64748B"/>
                            </StackPanel>
                        </DockPanel>

                        <UniformGrid x:Name="CoreGrid" Columns="4" Margin="-5,0,-5,16"/>

                        <!-- Subsystems Grid: GPU, RAM, Battery, FPS -->
                        <Grid x:Name="SecondaryGrid"/>
                    </StackPanel>
                </ScrollViewer>

                <!-- ================= SENSORS & LOG TAB ================= -->
                <ScrollViewer x:Name="SensorsPanel" Grid.Row="2" Padding="24,20" VerticalScrollBarVisibility="Auto" Visibility="Collapsed">
                    <StackPanel>
                        <DockPanel Margin="0,0,0,14">
                            <Button DockPanel.Dock="Right" Style="{StaticResource PrimaryBtn}" Content="Export CSV" Click="ExportCsv_Click"/>
                            <StackPanel>
                                <TextBlock Text="Sensors &amp; Telemetry Log" FontSize="17" FontWeight="Bold" Foreground="#0E1D30"/>
                                <TextBlock x:Name="SensorsCountText" Text="Live sensor channels with session Min / Max / Avg." FontSize="11.5" Foreground="#64748B" Margin="0,2,0,0"/>
                            </StackPanel>
                        </DockPanel>

                        <Border Background="White" CornerRadius="12" BorderBrush="#DCE3EC" BorderThickness="1" Padding="0,0,0,6">
                            <StackPanel>
                                <Border Background="#F8FAFC" CornerRadius="11,11,0,0" BorderBrush="#E2E8F0" BorderThickness="0,0,0,1" Padding="18,10">
                                    <Grid>
                                        <Grid.ColumnDefinitions>
                                            <ColumnDefinition Width="3*"/>
                                            <ColumnDefinition Width="*"/>
                                            <ColumnDefinition Width="*"/>
                                            <ColumnDefinition Width="*"/>
                                            <ColumnDefinition Width="*"/>
                                            <ColumnDefinition Width="*"/>
                                        </Grid.ColumnDefinitions>
                                        <TextBlock Grid.Column="0" Text="Sensor" FontSize="11" FontWeight="Bold" Foreground="#5B6B7F"/>
                                        <TextBlock Grid.Column="1" Text="Group" FontSize="11" FontWeight="Bold" Foreground="#5B6B7F"/>
                                        <TextBlock Grid.Column="2" Text="Current" FontSize="11" FontWeight="Bold" Foreground="#5B6B7F" HorizontalAlignment="Right"/>
                                        <TextBlock Grid.Column="3" Text="Min" FontSize="11" FontWeight="Bold" Foreground="#5B6B7F" HorizontalAlignment="Right"/>
                                        <TextBlock Grid.Column="4" Text="Max" FontSize="11" FontWeight="Bold" Foreground="#5B6B7F" HorizontalAlignment="Right"/>
                                        <TextBlock Grid.Column="5" Text="Status" FontSize="11" FontWeight="Bold" Foreground="#5B6B7F" HorizontalAlignment="Right"/>
                                    </Grid>
                                </Border>
                                <StackPanel x:Name="SensorRowsPanel"/>
                            </StackPanel>
                        </Border>
                    </StackPanel>
                </ScrollViewer>

                <!-- ================= OVERLAY TAB ================= -->
                <ScrollViewer x:Name="OverlayPanel" Grid.Row="2" Padding="24,20" VerticalScrollBarVisibility="Auto" Visibility="Collapsed">
                    <StackPanel>
                        <DockPanel Margin="0,0,0,14">
                            <StackPanel DockPanel.Dock="Right" Orientation="Horizontal" VerticalAlignment="Center">
                                <Border CornerRadius="8" Background="#E4EAF1" Padding="3" Margin="0,0,8,0">
                                    <StackPanel Orientation="Horizontal">
                                        <Button x:Name="LayoutStackedBtn" Style="{StaticResource SegmentBtn}" Content="Stacked"
                                                Background="White" Foreground="#0E1D30" Click="SetStackedLayout_Click"/>
                                        <Button x:Name="LayoutBarBtn" Style="{StaticResource SegmentBtn}" Content="Single-Line Bar"
                                                Click="SetBarLayout_Click"/>
                                    </StackPanel>
                                </Border>
                                <Button x:Name="ShowHideOverlayBtn" Style="{StaticResource PrimaryBtn}" Content="Show Overlay"
                                        Click="ToggleOverlay_Click"/>
                            </StackPanel>
                            <StackPanel VerticalAlignment="Center">
                                <TextBlock Text="Desktop Overlay Designer" FontSize="17" FontWeight="Bold" Foreground="#0E1D30"/>
                                <TextBlock Text="Live preview of your transparent always-on-top overlay bar." FontSize="11.5"
                                           Foreground="#64748B" Margin="0,2,0,0"/>
                            </StackPanel>
                        </DockPanel>

                        <Border CornerRadius="14" Height="270" Margin="0,0,0,14" BorderBrush="#1C2A3B" BorderThickness="1">
                            <Border.Background>
                                <LinearGradientBrush StartPoint="0,0" EndPoint="1,1">
                                    <GradientStop Color="#061221" Offset="0"/>
                                    <GradientStop Color="#0B2240" Offset="0.55"/>
                                    <GradientStop Color="#071529" Offset="1"/>
                                </LinearGradientBrush>
                            </Border.Background>
                            <Grid>
                                <Border x:Name="PreviewOverlayCard" CornerRadius="8" BorderBrush="#33FFFFFF" BorderThickness="1"
                                        Padding="16,12" Background="#CC0E1D30" HorizontalAlignment="Left" VerticalAlignment="Top" Margin="28,28">
                                    <StackPanel x:Name="PreviewOverlayStack" Orientation="Vertical"/>
                                </Border>
                                <TextBlock x:Name="PreviewPosText" Text="POS (28, 28)" FontFamily="Consolas" FontSize="10.5"
                                           Foreground="#64748B" HorizontalAlignment="Left" VerticalAlignment="Bottom" Margin="16,12"/>
                                <TextBlock Text="Click Show Overlay (or green title-bar dot) to toggle live desktop bar" FontSize="10.5"
                                           Foreground="#64748B" HorizontalAlignment="Right" VerticalAlignment="Bottom" Margin="16,12"/>
                            </Grid>
                        </Border>

                        <Border Background="White" CornerRadius="12" BorderBrush="#DCE3EC" BorderThickness="1" Padding="18,15" Margin="0,0,0,14">
                            <StackPanel>
                                <DockPanel Margin="0,0,0,10">
                                    <StackPanel DockPanel.Dock="Right" Orientation="Horizontal" VerticalAlignment="Center">
                                        <Button Style="{StaticResource SecondaryBtn}" Content="Minimal" Padding="10,4" FontSize="11"
                                                Click="PresetMinimal_Click" Margin="0,0,6,0"/>
                                        <Button Style="{StaticResource SecondaryBtn}" Content="Show All" Padding="10,4" FontSize="11"
                                                Click="PresetAll_Click"/>
                                    </StackPanel>
                                    <StackPanel>
                                        <TextBlock Text="Overlay Items" FontSize="13.5" FontWeight="Bold" Foreground="#0E1D30"/>
                                        <TextBlock Text="Toggle which sensors appear on the bar and stacked overlay." FontSize="11" Foreground="#64748B"/>
                                    </StackPanel>
                                </DockPanel>
                                <WrapPanel>
                                    <CheckBox x:Name="OvCpuTempBox" Style="{StaticResource MetricPill}" Content="CPU Temp" Checked="SettingsControl_Changed" Unchecked="SettingsControl_Changed"/>
                                    <CheckBox x:Name="OvCpuUsageBox" Style="{StaticResource MetricPill}" Content="CPU %" Checked="SettingsControl_Changed" Unchecked="SettingsControl_Changed"/>
                                    <CheckBox x:Name="OvCpuClockBox" Style="{StaticResource MetricPill}" Content="Clock (GHz)" Checked="SettingsControl_Changed" Unchecked="SettingsControl_Changed"/>
                                    <CheckBox x:Name="OvCpuPowerBox" Style="{StaticResource MetricPill}" Content="Power (W)" Checked="SettingsControl_Changed" Unchecked="SettingsControl_Changed"/>
                                    <CheckBox x:Name="OvGpuTempBox" Style="{StaticResource MetricPill}" Content="GPU Temp" Checked="SettingsControl_Changed" Unchecked="SettingsControl_Changed"/>
                                    <CheckBox x:Name="OvGpuUsageBox" Style="{StaticResource MetricPill}" Content="GPU %" Checked="SettingsControl_Changed" Unchecked="SettingsControl_Changed"/>
                                    <CheckBox x:Name="OvRamBox" Style="{StaticResource MetricPill}" Content="RAM" Checked="SettingsControl_Changed" Unchecked="SettingsControl_Changed"/>
                                    <CheckBox x:Name="OvBatteryBox" Style="{StaticResource MetricPill}" Content="Battery" Checked="SettingsControl_Changed" Unchecked="SettingsControl_Changed"/>
                                    <CheckBox x:Name="OvFpsBox" Style="{StaticResource MetricPill}" Content="FPS" Checked="SettingsControl_Changed" Unchecked="SettingsControl_Changed"/>
                                </WrapPanel>
                            </StackPanel>
                        </Border>

                        <Grid>
                            <Grid.ColumnDefinitions>
                                <ColumnDefinition Width="*"/>
                                <ColumnDefinition Width="12"/>
                                <ColumnDefinition Width="*"/>
                            </Grid.ColumnDefinitions>

                            <Border Grid.Column="0" Background="White" CornerRadius="12" BorderBrush="#DCE3EC" BorderThickness="1" Padding="18,16">
                                <StackPanel>
                                    <DockPanel Margin="0,0,0,14">
                                        <CheckBox x:Name="ClickThroughBox" DockPanel.Dock="Right" VerticalAlignment="Center"
                                                  Content="Lock" FontWeight="SemiBold" FontSize="12"
                                                  Checked="SettingsControl_Changed" Unchecked="SettingsControl_Changed"/>
                                        <StackPanel>
                                            <TextBlock Text="Click-Through Lock" FontSize="12.5" FontWeight="Bold" Foreground="#0E1D30"/>
                                            <TextBlock Text="Passes clicks through to games" FontSize="10.5" Foreground="#64748B"/>
                                        </StackPanel>
                                    </DockPanel>
                                    <DockPanel Margin="0,0,0,4">
                                        <TextBlock x:Name="OpacityPctText" DockPanel.Dock="Right" Text="82%" FontFamily="Consolas"
                                                   FontWeight="Bold" FontSize="12" Foreground="#0E1D30"/>
                                        <TextBlock Text="Background Opacity" FontSize="12" FontWeight="SemiBold" Foreground="#334155"/>
                                    </DockPanel>
                                    <Slider x:Name="OpacitySlider" Minimum="0.15" Maximum="1.0" TickFrequency="0.05"
                                            Value="0.82" ValueChanged="OpacitySlider_ValueChanged" Margin="0,0,0,14"/>
                                    <DockPanel>
                                        <Button DockPanel.Dock="Right" Style="{StaticResource SecondaryBtn}" Content="Reset Position"
                                                Padding="10,4" FontSize="11" Click="ResetOverlayPos_Click"/>
                                        <TextBlock Text="Coordinates" FontSize="12" FontWeight="SemiBold" Foreground="#64748B" VerticalAlignment="Center"/>
                                    </DockPanel>
                                </StackPanel>
                            </Border>

                            <Border Grid.Column="2" Background="White" CornerRadius="12" BorderBrush="#DCE3EC" BorderThickness="1" Padding="18,16">
                                <StackPanel>
                                    <DockPanel Margin="0,0,0,14">
                                        <CheckBox x:Name="AutoColorBox" DockPanel.Dock="Right" VerticalAlignment="Center"
                                                  Content="On" FontWeight="SemiBold" FontSize="12"
                                                  Checked="SettingsControl_Changed" Unchecked="SettingsControl_Changed"/>
                                        <StackPanel>
                                            <TextBlock Text="Dynamic Auto-Color" FontSize="12.5" FontWeight="Bold" Foreground="#0E1D30"/>
                                            <TextBlock Text="Shifts green, blue, amber, and red by temp" FontSize="10.5" Foreground="#64748B"/>
                                        </StackPanel>
                                    </DockPanel>
                                    <DockPanel Margin="0,0,0,10">
                                        <TextBox x:Name="CustomColorBox" DockPanel.Dock="Right" Width="82" Text="#E2E8F0"
                                                 FontFamily="Consolas" FontSize="11.5" Padding="6,3"
                                                 BorderBrush="#CBD5E1" TextChanged="CustomColorBox_TextChanged"/>
                                        <TextBlock Text="Custom Text Color" FontSize="12" FontWeight="SemiBold"
                                                   Foreground="#334155" VerticalAlignment="Center"/>
                                    </DockPanel>
                                    <StackPanel Orientation="Horizontal">
                                        <Button Style="{StaticResource SwatchDot}" Background="#FFFFFF" Tag="#FFFFFF" Click="Swatch_Click"/>
                                        <Button Style="{StaticResource SwatchDot}" Background="#34D399" Tag="#34D399" Click="Swatch_Click"/>
                                        <Button Style="{StaticResource SwatchDot}" Background="#60A5FA" Tag="#60A5FA" Click="Swatch_Click"/>
                                        <Button Style="{StaticResource SwatchDot}" Background="#FBBF24" Tag="#FBBF24" Click="Swatch_Click"/>
                                        <Button Style="{StaticResource SwatchDot}" Background="#F87171" Tag="#F87171" Click="Swatch_Click"/>
                                        <Button Style="{StaticResource SwatchDot}" Background="#A7F3D0" Tag="#A7F3D0" Click="Swatch_Click"/>
                                    </StackPanel>
                                </StackPanel>
                            </Border>
                        </Grid>
                    </StackPanel>
                </ScrollViewer>

                <!-- ================= SYSTEM INFO TAB ================= -->
                <ScrollViewer x:Name="SysInfoPanel" Grid.Row="2" Padding="24,20" VerticalScrollBarVisibility="Auto" Visibility="Collapsed">
                    <StackPanel>
                        <DockPanel Margin="0,0,0,14">
                            <Button DockPanel.Dock="Right" Style="{StaticResource PrimaryBtn}" Content="Copy Report" Click="CopySpecs_Click"/>
                            <StackPanel>
                                <TextBlock Text="System Specifications" FontSize="17" FontWeight="Bold" Foreground="#0E1D30"/>
                                <TextBlock Text="Collected asynchronously from Windows WMI and registry APIs." FontSize="11.5"
                                           Foreground="#64748B" Margin="0,2,0,0"/>
                            </StackPanel>
                        </DockPanel>
                        <Border Background="White" CornerRadius="12" BorderBrush="#DCE3EC" BorderThickness="1" Padding="20,8">
                            <StackPanel x:Name="SysInfoRows"/>
                        </Border>
                    </StackPanel>
                </ScrollViewer>

                <!-- ================= SETTINGS TAB ================= -->
                <ScrollViewer x:Name="SettingsPanel" Grid.Row="2" Padding="24,20" VerticalScrollBarVisibility="Auto" Visibility="Collapsed">
                    <StackPanel>
                        <DockPanel Margin="0,0,0,14">
                            <Button DockPanel.Dock="Right" Style="{StaticResource SecondaryBtn}" Content="Reset Defaults"
                                    Click="ResetDefaults_Click"/>
                            <StackPanel>
                                <TextBlock Text="Preferences" FontSize="17" FontWeight="Bold" Foreground="#0E1D30"/>
                                <TextBlock Text="Saved portably as settings.json right beside CorePulse.exe." FontSize="11.5"
                                           Foreground="#64748B" Margin="0,2,0,0"/>
                            </StackPanel>
                        </DockPanel>

                        <Border Background="White" CornerRadius="12" BorderBrush="#DCE3EC" BorderThickness="1" Padding="22,18">
                            <StackPanel>
                                <DockPanel Margin="0,0,0,16">
                                    <Border DockPanel.Dock="Right" CornerRadius="8" Background="#E4EAF1" Padding="3">
                                        <StackPanel Orientation="Horizontal">
                                            <Button x:Name="UnitCBtn" Style="{StaticResource SegmentBtn}" Content="°C Celsius"
                                                    Background="White" Foreground="#0E1D30" Click="SetCelsius_Click"/>
                                            <Button x:Name="UnitFBtn" Style="{StaticResource SegmentBtn}" Content="°F Fahrenheit"
                                                    Click="SetFahrenheit_Click"/>
                                        </StackPanel>
                                    </Border>
                                    <StackPanel VerticalAlignment="Center">
                                        <TextBlock Text="Temperature Unit" FontSize="13" FontWeight="Bold" Foreground="#0E1D30"/>
                                        <TextBlock Text="Applies to dashboard cards, chart, tray tooltip, and overlay." FontSize="11" Foreground="#64748B"/>
                                    </StackPanel>
                                </DockPanel>

                                <Border Height="1" Background="#EDF1F5" Margin="0,0,0,16"/>

                                <DockPanel Margin="0,0,0,16">
                                    <Border DockPanel.Dock="Right" CornerRadius="8" Background="#E4EAF1" Padding="3">
                                        <StackPanel Orientation="Horizontal">
                                            <Button x:Name="Poll500Btn" Style="{StaticResource SegmentBtn}" Content="500ms" Click="SetPoll500_Click"/>
                                            <Button x:Name="Poll1000Btn" Style="{StaticResource SegmentBtn}" Content="1s"
                                                    Background="White" Foreground="#0E1D30" Click="SetPoll1000_Click"/>
                                            <Button x:Name="Poll2000Btn" Style="{StaticResource SegmentBtn}" Content="2s" Click="SetPoll2000_Click"/>
                                        </StackPanel>
                                    </Border>
                                    <StackPanel VerticalAlignment="Center">
                                        <TextBlock Text="Polling Interval" FontSize="13" FontWeight="Bold" Foreground="#0E1D30"/>
                                        <TextBlock Text="How often hardware sensors refresh." FontSize="11" Foreground="#64748B"/>
                                    </StackPanel>
                                </DockPanel>

                                <Border Height="1" Background="#EDF1F5" Margin="0,0,0,16"/>

                                <DockPanel Margin="0,0,0,16">
                                    <ComboBox x:Name="GpuModeCombo" DockPanel.Dock="Right" Width="160" VerticalAlignment="Center"
                                              SelectionChanged="GpuModeCombo_SelectionChanged">
                                        <ComboBoxItem Content="Auto (Discrete)" Tag="Auto"/>
                                        <ComboBoxItem Content="Discrete Only" Tag="DiscreteOnly"/>
                                        <ComboBoxItem Content="Show All GPUs" Tag="ShowAll"/>
                                        <ComboBoxItem Content="Hidden" Tag="Hidden"/>
                                    </ComboBox>
                                    <StackPanel VerticalAlignment="Center">
                                        <TextBlock Text="GPU Visibility" FontSize="13" FontWeight="Bold" Foreground="#0E1D30"/>
                                        <TextBlock Text="Choose which graphics adapters appear on Monitor." FontSize="11" Foreground="#64748B"/>
                                    </StackPanel>
                                </DockPanel>

                                <Border Height="1" Background="#EDF1F5" Margin="0,0,0,14"/>

                                <CheckBox x:Name="AlwaysOnTopBox" Content="Keep floating overlay always on top of other windows"
                                          FontSize="12.5" FontWeight="Medium" Foreground="#0E1D30" Margin="0,0,0,10"
                                          Checked="SettingsControl_Changed" Unchecked="SettingsControl_Changed"/>
                                <CheckBox x:Name="MinimizeToTrayBox" Content="Hide to system tray when pressing the red dot"
                                          FontSize="12.5" FontWeight="Medium" Foreground="#0E1D30"
                                          Checked="SettingsControl_Changed" Unchecked="SettingsControl_Changed"/>
                            </StackPanel>
                        </Border>
                    </StackPanel>
                </ScrollViewer>
            </Grid>
        </Grid>
    </Border>
</Window>`,
  },
  {
    path: 'Views/DashboardWindow.xaml.cs',
    folder: 'Views',
    name: 'DashboardWindow.xaml.cs',
    language: 'csharp',
    description: 'Drives the 1180x800 workstation dashboard: live WPF rolling chart, 4-column hero KPIs, P/E core grid, Sensors table with CSV export, Overlay designer preview, and Settings.',
    content: `using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.Linq;
using System.Text;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Input;
using System.Windows.Media;
using System.Windows.Shapes;
using Microsoft.Win32;
using CorePulse.Helpers;
using CorePulse.Models;
using CorePulse.Services;

namespace CorePulse.Views
{
    public partial class DashboardWindow : Window
    {
        private class HistoryPoint
        {
            public DateTime Timestamp;
            public double CpuTempC;
            public double CpuLoadPct;
            public double CpuPowerW;
            public double? GpuTempC;
        }

        private const int MaxHistory = 60;
        private readonly List<HistoryPoint> _history = new List<HistoryPoint>();
        private AppSettings _settings;
        private readonly HardwareMonitorService _monitor;
        private readonly SystemInfoService _sysInfo;
        private readonly OverlayWindow _overlay;
        private readonly Action<AppSettings> _onSettingsChanged;
        private readonly Action _onExitRequested;
        private HardwareSnapshot _lastSnapshot;
        private Dictionary<string, string> _sysInfoMap = new Dictionary<string, string>();
        private bool _loadingSettingsUi;
        private string _coreFilter = "all";
        private string _chartMetric = "cpuTemp";

        public DashboardWindow(
            AppSettings settings,
            HardwareMonitorService monitor,
            SystemInfoService sysInfo,
            OverlayWindow overlay,
            Action<AppSettings> onSettingsChanged,
            Action onExitRequested)
        {
            _loadingSettingsUi = true;
            try
            {
                InitializeComponent();
            }
            finally
            {
                _loadingSettingsUi = false;
            }
            _settings = settings;
            _monitor = monitor;
            _sysInfo = sysInfo;
            _overlay = overlay;
            _onSettingsChanged = onSettingsChanged;
            _onExitRequested = onExitRequested;
            SyncSettingsUi();
            LoadSystemInfoAsync();
        }

        public void ApplySettings(AppSettings settings)
        {
            _settings = settings;
            SyncSettingsUi();
            if (_lastSnapshot != null)
            {
                UpdateSnapshot(_lastSnapshot);
            }
        }

        private void SyncSettingsUi()
        {
            _loadingSettingsUi = true;
            try
            {
                OvCpuTempBox.IsChecked = _settings.OverlayShowCpuTemp;
                OvCpuUsageBox.IsChecked = _settings.OverlayShowCpuUsage;
                OvCpuClockBox.IsChecked = _settings.OverlayShowCpuClock;
                OvCpuPowerBox.IsChecked = _settings.OverlayShowCpuPower;
                OvGpuTempBox.IsChecked = _settings.OverlayShowGpuTemp;
                OvGpuUsageBox.IsChecked = _settings.OverlayShowGpuUsage;
                OvRamBox.IsChecked = _settings.OverlayShowRam;
                OvBatteryBox.IsChecked = _settings.OverlayShowBattery;
                OvFpsBox.IsChecked = _settings.ShowFpsInOverlay;

                ClickThroughBox.IsChecked = _settings.OverlayClickThrough;
                AutoColorBox.IsChecked = _settings.OverlayAutoColor;
                OpacitySlider.Value = Math.Max(0.15, Math.Min(1.0, _settings.OverlayOpacity));
                OpacityPctText.Text = $"{Math.Round(_settings.OverlayOpacity * 100):0}%";
                CustomColorBox.Text = string.IsNullOrWhiteSpace(_settings.OverlayTextColorHex)
                    ? "#E2E8F0"
                    : _settings.OverlayTextColorHex;
                CustomColorBox.IsEnabled = !_settings.OverlayAutoColor;
                PreviewPosText.Text = $"POS ({Math.Round(_settings.OverlayLeft):0}, {Math.Round(_settings.OverlayTop):0})";

                AlwaysOnTopBox.IsChecked = _settings.OverlayAlwaysOnTop;
                MinimizeToTrayBox.IsChecked = _settings.MinimizeToTray;
                string ovLabel = _settings.OverlayVisible ? "Hide Overlay" : "Show Overlay";
                ShowHideOverlayBtn.Content = ovLabel;
                SidebarOverlayBtn.Content = ovLabel;

                SetSegmentActive(LayoutStackedBtn, _settings.OverlayLayout == OverlayLayoutMode.Stacked);
                SetSegmentActive(LayoutBarBtn, _settings.OverlayLayout == OverlayLayoutMode.SingleLineBar);
                SetSegmentActive(UnitCBtn, _settings.Unit == TemperatureUnit.Celsius);
                SetSegmentActive(UnitFBtn, _settings.Unit == TemperatureUnit.Fahrenheit);
                SetSegmentActive(Poll500Btn, _settings.PollingIntervalMs <= 500);
                SetSegmentActive(Poll1000Btn, _settings.PollingIntervalMs > 500 && _settings.PollingIntervalMs <= 1000);
                SetSegmentActive(Poll2000Btn, _settings.PollingIntervalMs > 1000);

                foreach (ComboBoxItem item in GpuModeCombo.Items)
                {
                    if (string.Equals(Convert.ToString(item.Tag), _settings.GpuMode.ToString(), StringComparison.OrdinalIgnoreCase))
                    {
                        GpuModeCombo.SelectedItem = item;
                        break;
                    }
                }
            }
            finally
            {
                _loadingSettingsUi = false;
            }
        }

        private async void LoadSystemInfoAsync()
        {
            SysInfoRows.Children.Clear();
            try
            {
                _sysInfoMap = await _sysInfo.CollectAsync();
                int i = 0;
                foreach (var kv in _sysInfoMap)
                {
                    Border row = new Border
                    {
                        BorderBrush = new SolidColorBrush((Color)ColorConverter.ConvertFromString("#EDF1F5")),
                        BorderThickness = new Thickness(0, i == 0 ? 0 : 1, 0, 0),
                        Padding = new Thickness(0, 11, 0, 11)
                    };
                    DockPanel dp = new DockPanel();
                    TextBlock keyTb = new TextBlock
                    {
                        Text = kv.Key,
                        Width = 190,
                        FontSize = 12,
                        FontWeight = FontWeights.SemiBold,
                        Foreground = new SolidColorBrush((Color)ColorConverter.ConvertFromString("#5B6B7F")),
                        VerticalAlignment = VerticalAlignment.Center
                    };
                    DockPanel.SetDock(keyTb, Dock.Left);
                    dp.Children.Add(keyTb);
                    dp.Children.Add(new TextBlock
                    {
                        Text = kv.Value,
                        FontFamily = new FontFamily("Consolas"),
                        FontSize = 12,
                        Foreground = new SolidColorBrush((Color)ColorConverter.ConvertFromString("#0E1D30")),
                        TextWrapping = TextWrapping.Wrap,
                        VerticalAlignment = VerticalAlignment.Center
                    });
                    row.Child = dp;
                    SysInfoRows.Children.Add(row);
                    i++;
                }
            }
            catch
            {
                SysInfoRows.Children.Add(new TextBlock
                {
                    Text = "System information unavailable.",
                    Foreground = Brushes.SlateGray,
                    Margin = new Thickness(0, 12, 0, 12)
                });
            }
        }

        public void UpdateSnapshot(HardwareSnapshot snap)
        {
            if (snap == null) return;
            _lastSnapshot = snap;

            List<GpuMetric> visibleGpus = FilterVisibleGpus(snap.Gpus);
            GpuMetric primaryGpu = visibleGpus.FirstOrDefault();

            // Record rolling telemetry sample
            if (_history.Count == 0 || (snap.Timestamp - _history[_history.Count - 1].Timestamp).TotalMilliseconds >= 400)
            {
                if (_history.Count >= MaxHistory) _history.RemoveAt(0);
                _history.Add(new HistoryPoint
                {
                    Timestamp = snap.Timestamp,
                    CpuTempC = snap.CpuPackageTempC ?? 0,
                    CpuLoadPct = snap.CpuLoadPct ?? 0,
                    CpuPowerW = snap.CpuPowerW ?? 0,
                    GpuTempC = primaryGpu != null ? primaryGpu.TemperatureC : null
                });
            }

            bool showBanner = snap.DriverRequiresElevation || snap.MissingPawnIoDriver || !string.IsNullOrEmpty(snap.DiagnosticMessage);
            ElevationBanner.Visibility = showBanner ? Visibility.Visible : Visibility.Collapsed;
            DiagnosticText.Text = string.IsNullOrEmpty(snap.DiagnosticMessage)
                ? "Low-level CPU sensors unavailable."
                : snap.DiagnosticMessage;
            ElevateBtn.Visibility = snap.DriverRequiresElevation ? Visibility.Visible : Visibility.Collapsed;
            InstallPawnIoBtn.Visibility = snap.MissingPawnIoDriver ? Visibility.Visible : Visibility.Collapsed;

            double tjMax = snap.TjMaxC ?? 100.0;
            string cpuTitle = string.IsNullOrWhiteSpace(snap.CpuName) ? "Processor" : snap.CpuName;
            HeaderSubText.Text = $"{cpuTitle} · Polling {_settings.PollingIntervalMs}ms · {_history.Count} samples";

            // Hero KPI 1: CPU Package
            PkgTempText.Text = snap.CpuPackageTempC.HasValue
                ? ThermalColorHelper.FormatTemp(snap.CpuPackageTempC.Value, _settings.Unit)
                : "--";
            Brush pkgBrush = snap.CpuPackageTempC.HasValue
                ? ThermalColorHelper.GetDashboardBrush(snap.CpuPackageTempC.Value, tjMax)
                : new SolidColorBrush((Color)ColorConverter.ConvertFromString("#64748B"));
            PkgTempText.Foreground = pkgBrush;
            KpiCpuStatusText.Text = snap.CpuPackageTempC.HasValue ? GetThermalStatus(snap.CpuPackageTempC.Value) : "Restricted";
            KpiCpuStatusText.Foreground = pkgBrush;
            if (snap.TjMaxC.HasValue && snap.CpuPackageTempC.HasValue)
            {
                double headroom = Math.Max(0, snap.TjMaxC.Value - snap.CpuPackageTempC.Value);
                TjMaxSubText.Text = $"Tj. Max {ThermalColorHelper.FormatTemp(snap.TjMaxC.Value, _settings.Unit)} · {ThermalColorHelper.FormatTemp(headroom, _settings.Unit)} left";
            }
            else
            {
                TjMaxSubText.Text = snap.TjMaxC.HasValue ? $"Tj. Max {ThermalColorHelper.FormatTemp(snap.TjMaxC.Value, _settings.Unit)}" : "Needs PawnIO";
            }

            // Hero KPI 2: CPU Load
            CpuClockText.Text = snap.CpuClockGhz.HasValue ? $"{snap.CpuClockGhz.Value:0.0} GHz" : "-- GHz";
            double loadVal = snap.CpuLoadPct.HasValue ? Math.Max(0, Math.Min(100, snap.CpuLoadPct.Value)) : 0;
            LoadText.Text = snap.CpuLoadPct.HasValue ? $"{Math.Round(loadVal):0}%" : "--";
            double loadRatio = Math.Max(0.02, Math.Min(1.0, loadVal / 100.0));
            LoadBarFillCol.Width = new GridLength(loadRatio, GridUnitType.Star);
            LoadBarRestCol.Width = new GridLength(Math.Max(0.001, 1.0 - loadRatio), GridUnitType.Star);

            // Hero KPI 3: Package Power
            PowerText.Text = snap.CpuPowerW.HasValue ? $"{Math.Round(snap.CpuPowerW.Value):0}W" : "--";
            PowerSubText.Text = snap.CpuPowerW.HasValue ? "Live RAPL" : "Unavailable";
            double pwrRatio = snap.CpuPowerW.HasValue ? Math.Max(0.02, Math.Min(1.0, snap.CpuPowerW.Value / 180.0)) : 0.02;
            PowerBarFillCol.Width = new GridLength(pwrRatio, GridUnitType.Star);
            PowerBarRestCol.Width = new GridLength(Math.Max(0.001, 1.0 - pwrRatio), GridUnitType.Star);

            // Hero KPI 4: Primary GPU or System Memory
            if (primaryGpu != null)
            {
                KpiFourthTitle.Text = primaryGpu.IsDiscrete ? "Discrete GPU" : "Integrated GPU";
                KpiFourthBadge.Text = primaryGpu.LoadPct.HasValue ? $"{primaryGpu.LoadPct.Value:0}%" : "Active";
                KpiFourthValue.Text = primaryGpu.TemperatureC.HasValue
                    ? ThermalColorHelper.FormatTemp(primaryGpu.TemperatureC.Value, _settings.Unit)
                    : "--";
                KpiFourthValue.Foreground = primaryGpu.TemperatureC.HasValue
                    ? ThermalColorHelper.GetDashboardBrush(primaryGpu.TemperatureC.Value, 95)
                    : new SolidColorBrush((Color)ColorConverter.ConvertFromString("#0E1D30"));
                KpiFourthSub.Text = primaryGpu.VramUsedGb.HasValue && primaryGpu.VramTotalGb.HasValue
                    ? $"{primaryGpu.VramUsedGb.Value:0.0}/{primaryGpu.VramTotalGb.Value:0} GB VRAM"
                    : primaryGpu.Name;
            }
            else
            {
                KpiFourthTitle.Text = "System Memory";
                KpiFourthBadge.Text = snap.MemoryTotalGb.HasValue ? $"{snap.MemoryTotalGb.Value:0} GB" : "RAM";
                KpiFourthValue.Text = snap.MemoryLoadPct.HasValue ? $"{snap.MemoryLoadPct.Value:0}%" : "--";
                KpiFourthValue.Foreground = new SolidColorBrush((Color)ColorConverter.ConvertFromString("#0E1D30"));
                KpiFourthSub.Text = snap.MemoryUsedGb.HasValue ? $"{snap.MemoryUsedGb.Value:0.0} GB in use" : "Physical memory";
            }

            // Hybrid P/E Filter & Per-Core Grid
            int pCount = snap.Cores.Count(c => c.Label.IndexOf("(P)", StringComparison.OrdinalIgnoreCase) >= 0);
            int eCount = snap.Cores.Count(c => c.Label.IndexOf("(E)", StringComparison.OrdinalIgnoreCase) >= 0);
            bool hasHybrid = pCount > 0 && eCount > 0;
            CoreFilterBar.Visibility = hasHybrid ? Visibility.Visible : Visibility.Collapsed;
            if (hasHybrid)
            {
                FilterAllBtn.Content = $"All ({snap.Cores.Count})";
                FilterPBtn.Content = $"P-Cores ({pCount})";
                FilterEBtn.Content = $"E-Cores ({eCount})";
                SetSegmentActive(FilterAllBtn, _coreFilter == "all");
                SetSegmentActive(FilterPBtn, _coreFilter == "p");
                SetSegmentActive(FilterEBtn, _coreFilter == "e");
            }
            else
            {
                _coreFilter = "all";
            }

            CpuSubText.Text = snap.Cores.Count > 0
                ? (hasHybrid
                    ? $"{snap.Cores.Count} cores tracked ({pCount}P + {eCount}E) · Relative to {ThermalColorHelper.FormatTemp(tjMax, _settings.Unit)} Tj. Max"
                    : $"{snap.Cores.Count} CPU sensor(s) active · Relative to {ThermalColorHelper.FormatTemp(tjMax, _settings.Unit)} Tj. Max")
                : "No per-core temperature sensors returned — check banner above";

            List<CoreMetric> visibleCores = snap.Cores;
            if (hasHybrid && _coreFilter == "p")
                visibleCores = snap.Cores.Where(c => c.Label.IndexOf("(P)", StringComparison.OrdinalIgnoreCase) >= 0).ToList();
            else if (hasHybrid && _coreFilter == "e")
                visibleCores = snap.Cores.Where(c => c.Label.IndexOf("(E)", StringComparison.OrdinalIgnoreCase) >= 0).ToList();

            CoreGrid.Columns = visibleCores.Count > 4 ? 4 : Math.Max(1, Math.Min(4, visibleCores.Count));
            CoreGrid.Children.Clear();
            foreach (CoreMetric core in visibleCores)
            {
                CoreGrid.Children.Add(BuildCoreCard(core, tjMax));
            }

            // Secondary Subsystems Grid
            List<Border> cards = new List<Border>();
            foreach (GpuMetric gpu in visibleGpus)
            {
                string tempStr = gpu.TemperatureC.HasValue ? ThermalColorHelper.FormatTemp(gpu.TemperatureC.Value, _settings.Unit) : "--";
                string status = gpu.TemperatureC.HasValue ? GetThermalStatus(gpu.TemperatureC.Value) : "Active";
                Brush tempBrush = gpu.TemperatureC.HasValue
                    ? ThermalColorHelper.GetDashboardBrush(gpu.TemperatureC.Value, 95)
                    : new SolidColorBrush((Color)ColorConverter.ConvertFromString("#0E1D30"));

                var parts = new List<string>();
                if (gpu.LoadPct.HasValue) parts.Add($"{gpu.LoadPct.Value:0}%");
                if (gpu.ClockMhz.HasValue) parts.Add($"{gpu.ClockMhz.Value:0} MHz");
                if (gpu.PowerW.HasValue) parts.Add($"{gpu.PowerW.Value:0}W");
                if (gpu.VramUsedGb.HasValue && gpu.VramTotalGb.HasValue)
                    parts.Add($"{gpu.VramUsedGb.Value:0.0}/{gpu.VramTotalGb.Value:0} GB VRAM");
                else if (gpu.VramTotalGb.HasValue)
                    parts.Add($"{gpu.VramTotalGb.Value:0} GB VRAM");

                double vramRatio = (gpu.VramUsedGb.HasValue && gpu.VramTotalGb.HasValue && gpu.VramTotalGb.Value > 0)
                    ? gpu.VramUsedGb.Value / gpu.VramTotalGb.Value
                    : 0;
                cards.Add(BuildSecondaryCard(
                    gpu.IsDiscrete ? "GPU" : "iGPU", "#EEF2FF", "#4338CA",
                    gpu.IsDiscrete ? "Discrete GPU" : "Integrated GPU",
                    gpu.Name, parts.Count > 0 ? string.Join(" · ", parts) : "Graphics adapter detected",
                    tempStr, status, tempBrush, vramRatio, "#1652A8"));
            }

            if (snap.MemoryUsedGb.HasValue || snap.MemoryTotalGb.HasValue)
            {
                string ramVal = snap.MemoryLoadPct.HasValue ? $"{snap.MemoryLoadPct.Value:0}%" : "--";
                string ramTitle = snap.MemoryUsedGb.HasValue && snap.MemoryTotalGb.HasValue
                    ? $"{snap.MemoryUsedGb.Value:0.0} / {snap.MemoryTotalGb.Value:0.0} GB"
                    : "System RAM";
                double ramRatio = snap.MemoryLoadPct.HasValue ? snap.MemoryLoadPct.Value / 100.0 : 0;
                cards.Add(BuildSecondaryCard(
                    "RAM", "#ECFDF5", "#047857",
                    "System Memory", ramTitle, "Physical RAM committed & active",
                    ramVal, "In use",
                    new SolidColorBrush((Color)ColorConverter.ConvertFromString("#0E1D30")),
                    ramRatio, "#0B3F7A"));
            }

            if (snap.Battery != null && snap.Battery.IsPresent)
            {
                string state = snap.Battery.IsCharging ? "Charging on AC" : "Discharging";
                cards.Add(BuildSecondaryCard(
                    "BAT", "#FEF3C7", "#B45309",
                    "Battery", state, "Windows Power Status",
                    $"{snap.Battery.Percent}%", snap.Battery.IsCharging ? "Plugged in" : "On battery",
                    new SolidColorBrush((Color)ColorConverter.ConvertFromString("#1F7A4C")),
                    snap.Battery.Percent / 100.0, "#1F7A4C"));
            }

            if (snap.Fps.HasValue)
            {
                cards.Add(BuildSecondaryCard(
                    "FPS", "#F0FDF4", "#15803D",
                    "Game FPS", "Foreground App", "RTSS Shared Memory · Zero DLL injection",
                    $"{snap.Fps.Value}", "FPS",
                    new SolidColorBrush((Color)ColorConverter.ConvertFromString("#1F7A4C")),
                    0, "#1F7A4C"));
            }

            BuildSecondaryGrid(cards);
            RenderHistoryChart();
            UpdateSensorsTable(snap, visibleGpus);
            UpdateOverlayPreview(snap);
        }

        private void RenderHistoryChart()
        {
            if (TelemetryCanvas == null) return;
            TelemetryCanvas.Children.Clear();

            double w = TelemetryCanvas.ActualWidth;
            double h = TelemetryCanvas.ActualHeight;
            if (w < 80 || h < 60) return;

            SetSegmentActive(ChartCpuTempBtn, _chartMetric == "cpuTemp");
            SetSegmentActive(ChartCpuLoadBtn, _chartMetric == "cpuLoad");
            SetSegmentActive(ChartPowerBtn, _chartMetric == "cpuPower");
            SetSegmentActive(ChartGpuTempBtn, _chartMetric == "gpuTemp");

            double padL = 46;
            double padR = 14;
            double padT = 14;
            double padB = 22;
            double plotW = w - padL - padR;
            double plotH = h - padT - padB;

            List<double> vals = new List<double>();
            string unit = "%";
            double minScale = 0;
            double maxScale = 100;
            string strokeHex = "#1652A8";
            byte fillA = 34, fillR = 22, fillG = 82, fillB = 168;

            foreach (HistoryPoint p in _history)
            {
                if (_chartMetric == "cpuLoad") vals.Add(p.CpuLoadPct);
                else if (_chartMetric == "cpuPower") vals.Add(p.CpuPowerW);
                else if (_chartMetric == "gpuTemp") vals.Add(ToDisplayTemp(p.GpuTempC ?? 0));
                else vals.Add(ToDisplayTemp(p.CpuTempC));
            }

            if (_chartMetric == "cpuTemp" || _chartMetric == "gpuTemp")
            {
                unit = _settings.Unit == TemperatureUnit.Fahrenheit ? "°F" : "°C";
                minScale = _settings.Unit == TemperatureUnit.Fahrenheit ? 68 : 20;
                maxScale = _settings.Unit == TemperatureUnit.Fahrenheit ? 220 : 105;
            }
            else if (_chartMetric == "cpuPower")
            {
                unit = "W";
                strokeHex = "#B45309";
                fillR = 180; fillG = 83; fillB = 9;
                double peak = vals.Count > 0 ? Math.Max(100, vals.Max() * 1.25) : 120;
                maxScale = Math.Ceiling(peak / 20.0) * 20.0;
            }

            // Grid lines & Y-axis labels
            for (int step = 0; step <= 4; step++)
            {
                double t = step / 4.0;
                double y = padT + plotH - (t * plotH);
                double labelVal = minScale + (maxScale - minScale) * t;

                Line gridLine = new Line
                {
                    X1 = padL, X2 = w - padR, Y1 = y, Y2 = y,
                    Stroke = new SolidColorBrush((Color)ColorConverter.ConvertFromString("#E8EEF5")),
                    StrokeThickness = 1
                };
                TelemetryCanvas.Children.Add(gridLine);

                TextBlock lbl = new TextBlock
                {
                    Text = $"{Math.Round(labelVal):0}{unit}",
                    FontFamily = new FontFamily("Consolas"),
                    FontSize = 10,
                    Foreground = new SolidColorBrush((Color)ColorConverter.ConvertFromString("#7B8A9C"))
                };
                Canvas.SetLeft(lbl, 2);
                Canvas.SetTop(lbl, y - 7);
                TelemetryCanvas.Children.Add(lbl);
            }

            if (vals.Count == 0) return;
            ChartSummaryText.Text = $"Current {Math.Round(vals.Last()):0}{unit} · Min {Math.Round(vals.Min()):0}{unit} · Avg {Math.Round(vals.Average()):0}{unit} · Max {Math.Round(vals.Max()):0}{unit} ({vals.Count} samples)";

            PointCollection linePts = new PointCollection();
            PointCollection areaPts = new PointCollection();
            areaPts.Add(new Point(padL, padT + plotH));

            for (int i = 0; i < vals.Count; i++)
            {
                double x = vals.Count <= 1 ? padL + plotW : padL + (i / (double)(vals.Count - 1)) * plotW;
                double clamped = Math.Max(minScale, Math.Min(maxScale, vals[i]));
                double ratio = (clamped - minScale) / Math.Max(1.0, maxScale - minScale);
                double y = padT + plotH - ratio * plotH;
                linePts.Add(new Point(x, y));
                areaPts.Add(new Point(x, y));
            }
            areaPts.Add(new Point(padL + plotW, padT + plotH));

            Polygon area = new Polygon
            {
                Points = areaPts,
                Fill = new SolidColorBrush(Color.FromArgb(fillA, fillR, fillG, fillB))
            };
            TelemetryCanvas.Children.Add(area);

            Polyline line = new Polyline
            {
                Points = linePts,
                Stroke = new SolidColorBrush((Color)ColorConverter.ConvertFromString(strokeHex)),
                StrokeThickness = 2.2,
                StrokeLineJoin = PenLineJoin.Round
            };
            TelemetryCanvas.Children.Add(line);
        }

        private void UpdateSensorsTable(HardwareSnapshot snap, List<GpuMetric> visibleGpus)
        {
            if (SensorRowsPanel == null) return;
            SensorRowsPanel.Children.Clear();
            int count = 0;

            void AddRow(string name, string group, string cur, string min, string max, string status, Brush statusBrush)
            {
                Border row = new Border
                {
                    BorderBrush = new SolidColorBrush((Color)ColorConverter.ConvertFromString("#EEF2F6")),
                    BorderThickness = new Thickness(0, count == 0 ? 0 : 1, 0, 0),
                    Padding = new Thickness(18, 9, 18, 9)
                };
                Grid g = new Grid();
                g.ColumnDefinitions.Add(new ColumnDefinition { Width = new GridLength(3, GridUnitType.Star) });
                g.ColumnDefinitions.Add(new ColumnDefinition { Width = new GridLength(1, GridUnitType.Star) });
                g.ColumnDefinitions.Add(new ColumnDefinition { Width = new GridLength(1, GridUnitType.Star) });
                g.ColumnDefinitions.Add(new ColumnDefinition { Width = new GridLength(1, GridUnitType.Star) });
                g.ColumnDefinitions.Add(new ColumnDefinition { Width = new GridLength(1, GridUnitType.Star) });
                g.ColumnDefinitions.Add(new ColumnDefinition { Width = new GridLength(1, GridUnitType.Star) });

                TextBlock t0 = new TextBlock { Text = name, FontSize = 12, FontWeight = FontWeights.Medium, Foreground = new SolidColorBrush((Color)ColorConverter.ConvertFromString("#0E1D30")), TextTrimming = TextTrimming.CharacterEllipsis };
                TextBlock t1 = new TextBlock { Text = group, FontSize = 11.5, Foreground = new SolidColorBrush((Color)ColorConverter.ConvertFromString("#64748B")) };
                TextBlock t2 = new TextBlock { Text = cur, FontFamily = new FontFamily("Consolas"), FontSize = 12, FontWeight = FontWeights.Bold, Foreground = new SolidColorBrush((Color)ColorConverter.ConvertFromString("#0E1D30")), HorizontalAlignment = HorizontalAlignment.Right };
                TextBlock t3 = new TextBlock { Text = min, FontFamily = new FontFamily("Consolas"), FontSize = 11.5, Foreground = new SolidColorBrush((Color)ColorConverter.ConvertFromString("#64748B")), HorizontalAlignment = HorizontalAlignment.Right };
                TextBlock t4 = new TextBlock { Text = max, FontFamily = new FontFamily("Consolas"), FontSize = 11.5, Foreground = new SolidColorBrush((Color)ColorConverter.ConvertFromString("#64748B")), HorizontalAlignment = HorizontalAlignment.Right };
                TextBlock t5 = new TextBlock { Text = status, FontSize = 11.5, FontWeight = FontWeights.SemiBold, Foreground = statusBrush, HorizontalAlignment = HorizontalAlignment.Right };

                Grid.SetColumn(t0, 0); Grid.SetColumn(t1, 1); Grid.SetColumn(t2, 2);
                Grid.SetColumn(t3, 3); Grid.SetColumn(t4, 4); Grid.SetColumn(t5, 5);
                g.Children.Add(t0); g.Children.Add(t1); g.Children.Add(t2);
                g.Children.Add(t3); g.Children.Add(t4); g.Children.Add(t5);
                row.Child = g;
                SensorRowsPanel.Children.Add(row);
                count++;
            }

            Brush okBrush = new SolidColorBrush((Color)ColorConverter.ConvertFromString("#1F7A4C"));
            double tjMax = snap.TjMaxC ?? 100;

            if (snap.CpuPackageTempC.HasValue)
                AddRow("CPU Package Temperature", "CPU", ThermalColorHelper.FormatTemp(snap.CpuPackageTempC.Value, _settings.Unit), "—", ThermalColorHelper.FormatTemp(tjMax, _settings.Unit), GetThermalStatus(snap.CpuPackageTempC.Value), ThermalColorHelper.GetDashboardBrush(snap.CpuPackageTempC.Value, tjMax));
            if (snap.CpuLoadPct.HasValue)
                AddRow("CPU Total Utilization", "CPU", $"{snap.CpuLoadPct.Value:0}%", "—", "100%", snap.CpuLoadPct.Value >= 85 ? "Heavy" : "Nominal", okBrush);
            if (snap.CpuPowerW.HasValue)
                AddRow("CPU Package Power", "Power", $"{snap.CpuPowerW.Value:0} W", "—", "—", "Live", okBrush);

            foreach (CoreMetric c in snap.Cores)
            {
                AddRow($"{c.Label} ({c.ClockMhz / 1000.0:0.0} GHz · {c.LoadPct:0}%)", "CPU",
                    ThermalColorHelper.FormatTemp(c.TemperatureC, _settings.Unit),
                    ThermalColorHelper.FormatTemp(c.MinTempC, _settings.Unit),
                    ThermalColorHelper.FormatTemp(c.MaxTempC, _settings.Unit),
                    GetThermalStatus(c.TemperatureC),
                    ThermalColorHelper.GetDashboardBrush(c.TemperatureC, tjMax));
            }
            foreach (GpuMetric g in visibleGpus)
            {
                if (g.TemperatureC.HasValue)
                    AddRow($"{g.Name} — Temperature", "GPU", ThermalColorHelper.FormatTemp(g.TemperatureC.Value, _settings.Unit), "—", "95°C", GetThermalStatus(g.TemperatureC.Value), ThermalColorHelper.GetDashboardBrush(g.TemperatureC.Value, 95));
                if (g.LoadPct.HasValue)
                    AddRow($"{g.Name} — 3D Engine", "GPU", $"{g.LoadPct.Value:0}%", "—", "100%", "Active", new SolidColorBrush((Color)ColorConverter.ConvertFromString("#0B3F7A")));
            }
            if (snap.MemoryUsedGb.HasValue && snap.MemoryTotalGb.HasValue)
            {
                AddRow("Physical System Memory", "Memory", $"{snap.MemoryUsedGb.Value:0.0} GB", "—", $"{snap.MemoryTotalGb.Value:0.0} GB", $"{snap.MemoryLoadPct:0}%", okBrush);
            }

            SensorsCountText.Text = $"{count} active sensor channels · {_history.Count} rolling samples ready for CSV export.";
        }

        private Border BuildCoreCard(CoreMetric core, double tjMax)
        {
            SolidColorBrush accent = ThermalColorHelper.GetDashboardBrush(core.TemperatureC, tjMax);
            double ratio = Math.Max(0.03, Math.Min(1.0, core.TemperatureC / Math.Max(tjMax, 50)));

            Border card = new Border
            {
                Background = Brushes.White,
                CornerRadius = new CornerRadius(11),
                BorderBrush = new SolidColorBrush((Color)ColorConverter.ConvertFromString("#DCE3EC")),
                BorderThickness = new Thickness(1),
                Padding = new Thickness(15, 13, 15, 12),
                Margin = new Thickness(5)
            };

            StackPanel stack = new StackPanel();
            DockPanel topRow = new DockPanel();
            TextBlock loadTb = new TextBlock
            {
                Text = $"{Math.Round(core.LoadPct):0}%",
                FontFamily = new FontFamily("Consolas"),
                FontSize = 11,
                FontWeight = FontWeights.Bold,
                Foreground = new SolidColorBrush((Color)ColorConverter.ConvertFromString("#0B3F7A"))
            };
            DockPanel.SetDock(loadTb, Dock.Right);
            topRow.Children.Add(loadTb);
            topRow.Children.Add(new TextBlock
            {
                Text = core.Label,
                FontSize = 10.5,
                FontWeight = FontWeights.Bold,
                Foreground = new SolidColorBrush((Color)ColorConverter.ConvertFromString("#5B6B7F"))
            });
            stack.Children.Add(topRow);

            DockPanel midRow = new DockPanel { Margin = new Thickness(0, 5, 0, 8) };
            if (core.ClockMhz > 0)
            {
                TextBlock clkTb = new TextBlock
                {
                    Text = $"{core.ClockMhz / 1000.0:0.0} GHz",
                    FontFamily = new FontFamily("Consolas"),
                    FontSize = 11,
                    FontWeight = FontWeights.SemiBold,
                    Foreground = new SolidColorBrush((Color)ColorConverter.ConvertFromString("#64748B")),
                    VerticalAlignment = VerticalAlignment.Bottom,
                    Margin = new Thickness(0, 0, 0, 3)
                };
                DockPanel.SetDock(clkTb, Dock.Right);
                midRow.Children.Add(clkTb);
            }
            midRow.Children.Add(new TextBlock
            {
                Text = ThermalColorHelper.FormatTemp(core.TemperatureC, _settings.Unit),
                FontFamily = new FontFamily("Consolas"),
                FontSize = 24,
                FontWeight = FontWeights.Bold,
                Foreground = accent
            });
            stack.Children.Add(midRow);

            Border track = new Border
            {
                Height = 5,
                CornerRadius = new CornerRadius(2.5),
                Background = new SolidColorBrush((Color)ColorConverter.ConvertFromString("#E8EEF5")),
                Margin = new Thickness(0, 0, 0, 8)
            };
            Grid barGrid = new Grid();
            barGrid.ColumnDefinitions.Add(new ColumnDefinition { Width = new GridLength(ratio, GridUnitType.Star) });
            barGrid.ColumnDefinitions.Add(new ColumnDefinition { Width = new GridLength(Math.Max(0.001, 1.0 - ratio), GridUnitType.Star) });
            Border fill = new Border { CornerRadius = new CornerRadius(2.5), Background = accent };
            Grid.SetColumn(fill, 0);
            barGrid.Children.Add(fill);
            track.Child = barGrid;
            stack.Children.Add(track);

            stack.Children.Add(new TextBlock
            {
                Text = $"Min {ThermalColorHelper.FormatTemp(core.MinTempC, _settings.Unit)}  ·  Avg {ThermalColorHelper.FormatTemp(core.AvgTempC, _settings.Unit)}  ·  Max {ThermalColorHelper.FormatTemp(core.MaxTempC, _settings.Unit)}",
                FontFamily = new FontFamily("Consolas"),
                FontSize = 10,
                Foreground = new SolidColorBrush((Color)ColorConverter.ConvertFromString("#64748B"))
            });

            card.Child = stack;
            return card;
        }

        private Border BuildSecondaryCard(
            string badgeText, string badgeBg, string badgeFg,
            string kicker, string title, string detail,
            string bigValue, string subValue, Brush valueBrush,
            double barRatio, string barColorHex)
        {
            Border card = new Border
            {
                Background = Brushes.White,
                CornerRadius = new CornerRadius(12),
                BorderBrush = new SolidColorBrush((Color)ColorConverter.ConvertFromString("#DCE3EC")),
                BorderThickness = new Thickness(1),
                Padding = new Thickness(16, 14, 16, 14),
                Margin = new Thickness(5)
            };

            DockPanel dock = new DockPanel();
            StackPanel right = new StackPanel { VerticalAlignment = VerticalAlignment.Center, Margin = new Thickness(12, 0, 0, 0) };
            right.Children.Add(new TextBlock
            {
                Text = bigValue,
                FontFamily = new FontFamily("Consolas"),
                FontSize = 22,
                FontWeight = FontWeights.Bold,
                Foreground = valueBrush,
                HorizontalAlignment = HorizontalAlignment.Right
            });
            right.Children.Add(new TextBlock
            {
                Text = subValue,
                FontSize = 10.5,
                Foreground = new SolidColorBrush((Color)ColorConverter.ConvertFromString("#64748B")),
                HorizontalAlignment = HorizontalAlignment.Right
            });
            DockPanel.SetDock(right, Dock.Right);
            dock.Children.Add(right);

            StackPanel leftRow = new StackPanel { Orientation = Orientation.Horizontal, VerticalAlignment = VerticalAlignment.Center };
            Border badge = new Border
            {
                Width = 40, Height = 40, CornerRadius = new CornerRadius(10),
                Background = new SolidColorBrush((Color)ColorConverter.ConvertFromString(badgeBg)),
                Margin = new Thickness(0, 0, 12, 0)
            };
            badge.Child = new TextBlock
            {
                Text = badgeText, FontSize = 10, FontWeight = FontWeights.Bold,
                Foreground = new SolidColorBrush((Color)ColorConverter.ConvertFromString(badgeFg)),
                HorizontalAlignment = HorizontalAlignment.Center, VerticalAlignment = VerticalAlignment.Center
            };
            leftRow.Children.Add(badge);

            StackPanel textCol = new StackPanel { VerticalAlignment = VerticalAlignment.Center };
            textCol.Children.Add(new TextBlock
            {
                Text = kicker, FontSize = 10.5, FontWeight = FontWeights.SemiBold,
                Foreground = new SolidColorBrush((Color)ColorConverter.ConvertFromString("#5B6B7F"))
            });
            textCol.Children.Add(new TextBlock
            {
                Text = title, FontSize = 13, FontWeight = FontWeights.Bold,
                Foreground = new SolidColorBrush((Color)ColorConverter.ConvertFromString("#0E1D30")),
                TextTrimming = TextTrimming.CharacterEllipsis, MaxWidth = 280
            });
            textCol.Children.Add(new TextBlock
            {
                Text = detail, FontSize = 10.5,
                Foreground = new SolidColorBrush((Color)ColorConverter.ConvertFromString("#64748B")),
                Margin = new Thickness(0, 1, 0, 0)
            });

            if (barRatio > 0)
            {
                double clamped = Math.Max(0.03, Math.Min(1.0, barRatio));
                Border track = new Border
                {
                    Height = 4, Width = 200, HorizontalAlignment = HorizontalAlignment.Left,
                    CornerRadius = new CornerRadius(2),
                    Background = new SolidColorBrush((Color)ColorConverter.ConvertFromString("#E8EEF5")),
                    Margin = new Thickness(0, 6, 0, 0)
                };
                Grid g = new Grid();
                g.ColumnDefinitions.Add(new ColumnDefinition { Width = new GridLength(clamped, GridUnitType.Star) });
                g.ColumnDefinitions.Add(new ColumnDefinition { Width = new GridLength(Math.Max(0.001, 1.0 - clamped), GridUnitType.Star) });
                Border fill = new Border { CornerRadius = new CornerRadius(2), Background = new SolidColorBrush((Color)ColorConverter.ConvertFromString(barColorHex)) };
                Grid.SetColumn(fill, 0);
                g.Children.Add(fill);
                track.Child = g;
                textCol.Children.Add(track);
            }

            leftRow.Children.Add(textCol);
            dock.Children.Add(leftRow);
            card.Child = dock;
            return card;
        }

        private void BuildSecondaryGrid(List<Border> cards)
        {
            SecondaryGrid.Children.Clear();
            SecondaryGrid.RowDefinitions.Clear();
            SecondaryGrid.ColumnDefinitions.Clear();
            SecondaryGrid.Margin = new Thickness(-5, 0, -5, 0);

            if (cards.Count == 0) return;
            SecondaryGrid.ColumnDefinitions.Add(new ColumnDefinition { Width = new GridLength(1, GridUnitType.Star) });
            SecondaryGrid.ColumnDefinitions.Add(new ColumnDefinition { Width = new GridLength(1, GridUnitType.Star) });

            int rows = (cards.Count + 1) / 2;
            for (int r = 0; r < rows; r++)
                SecondaryGrid.RowDefinitions.Add(new RowDefinition { Height = GridLength.Auto });

            for (int i = 0; i < cards.Count; i++)
            {
                Border c = cards[i];
                Grid.SetRow(c, i / 2);
                Grid.SetColumn(c, i % 2);
                if (i == cards.Count - 1 && cards.Count % 2 == 1)
                    Grid.SetColumnSpan(c, 2);
                SecondaryGrid.Children.Add(c);
            }
        }

        private void UpdateOverlayPreview(HardwareSnapshot snap)
        {
            if (snap == null || _settings == null || PreviewOverlayCard == null || PreviewOverlayStack == null) return;
            byte alpha = (byte)(Math.Max(0.15, Math.Min(1.0, _settings.OverlayOpacity)) * 255);
            PreviewOverlayCard.Background = new SolidColorBrush(Color.FromArgb(alpha, 14, 29, 48));
            bool isBar = _settings.OverlayLayout == OverlayLayoutMode.SingleLineBar;
            PreviewOverlayStack.Orientation = isBar ? Orientation.Horizontal : Orientation.Vertical;
            PreviewOverlayStack.Children.Clear();

            double tjMax = snap.TjMaxC ?? 100.0;
            var items = new List<Tuple<string, string, SolidColorBrush>>();

            var cpuParts = new List<string>();
            if (_settings.OverlayShowCpuTemp && snap.CpuPackageTempC.HasValue)
                cpuParts.Add(ThermalColorHelper.FormatTemp(snap.CpuPackageTempC.Value, _settings.Unit));
            if (_settings.OverlayShowCpuUsage && snap.CpuLoadPct.HasValue)
                cpuParts.Add($"{snap.CpuLoadPct.Value:0}%");
            if (_settings.OverlayShowCpuClock && snap.CpuClockGhz.HasValue)
                cpuParts.Add($"{snap.CpuClockGhz.Value:0.0}G");
            if (_settings.OverlayShowCpuPower && snap.CpuPowerW.HasValue)
                cpuParts.Add($"{snap.CpuPowerW.Value:0}W");
            if (cpuParts.Count > 0)
            {
                items.Add(Tuple.Create("CPU", string.Join(" · ", cpuParts),
                    ThermalColorHelper.GetOverlayBrush(snap.CpuPackageTempC ?? 0, tjMax, _settings.OverlayAutoColor, _settings.OverlayTextColorHex)));
            }

            GpuMetric gpu = FilterVisibleGpus(snap.Gpus).FirstOrDefault();
            var gpuParts = new List<string>();
            if (gpu != null)
            {
                if (_settings.OverlayShowGpuTemp && gpu.TemperatureC.HasValue)
                    gpuParts.Add(ThermalColorHelper.FormatTemp(gpu.TemperatureC.Value, _settings.Unit));
                if (_settings.OverlayShowGpuUsage && gpu.LoadPct.HasValue)
                    gpuParts.Add($"{gpu.LoadPct.Value:0}%");
                if (gpuParts.Count > 0)
                {
                    items.Add(Tuple.Create(gpu.IsDiscrete ? "GPU" : "iGPU", string.Join(" · ", gpuParts),
                        ThermalColorHelper.GetOverlayBrush(gpu.TemperatureC ?? 0, 95, _settings.OverlayAutoColor, _settings.OverlayTextColorHex)));
                }
            }

            if (_settings.OverlayShowRam && snap.MemoryLoadPct.HasValue)
                items.Add(Tuple.Create("RAM", $"{snap.MemoryLoadPct.Value:0}%", Brushes.White));
            if (_settings.OverlayShowBattery && snap.Battery != null && snap.Battery.IsPresent)
                items.Add(Tuple.Create("BAT", $"{snap.Battery.Percent}%", new SolidColorBrush((Color)ColorConverter.ConvertFromString("#34D399"))));
            if (_settings.ShowFpsInOverlay && snap.Fps.HasValue)
                items.Add(Tuple.Create("FPS", $"{snap.Fps.Value}", new SolidColorBrush((Color)ColorConverter.ConvertFromString("#34D399"))));

            if (items.Count == 0)
            {
                PreviewOverlayStack.Children.Add(new TextBlock
                {
                    Text = "Enable items below to preview", FontFamily = new FontFamily("Consolas"),
                    FontSize = 11.5, Foreground = Brushes.SlateGray
                });
                return;
            }

            for (int i = 0; i < items.Count; i++)
            {
                if (isBar && i > 0)
                {
                    PreviewOverlayStack.Children.Add(new TextBlock
                    {
                        Text = "|", FontFamily = new FontFamily("Consolas"), FontSize = 12,
                        Foreground = new SolidColorBrush((Color)ColorConverter.ConvertFromString("#475569")),
                        Margin = new Thickness(10, 0, 10, 0)
                    });
                }

                StackPanel row = new StackPanel
                {
                    Orientation = Orientation.Horizontal,
                    Margin = isBar ? new Thickness(0) : new Thickness(0, i == 0 ? 0 : 4, 0, 0)
                };
                row.Children.Add(new TextBlock
                {
                    Text = items[i].Item1, Width = isBar ? double.NaN : 42,
                    FontFamily = new FontFamily("Consolas"), FontSize = 12, FontWeight = FontWeights.SemiBold,
                    Foreground = new SolidColorBrush((Color)ColorConverter.ConvertFromString("#94A3B8")),
                    Margin = new Thickness(0, 0, isBar ? 6 : 12, 0)
                });
                row.Children.Add(new TextBlock
                {
                    Text = items[i].Item2, FontFamily = new FontFamily("Consolas"), FontSize = 12,
                    FontWeight = FontWeights.Bold, Foreground = items[i].Item3
                });
                PreviewOverlayStack.Children.Add(row);
            }
        }

        private double ToDisplayTemp(double tempC)
        {
            return _settings.Unit == TemperatureUnit.Fahrenheit ? (tempC * 9.0 / 5.0) + 32.0 : tempC;
        }

        private List<GpuMetric> FilterVisibleGpus(List<GpuMetric> all)
        {
            if (all == null || all.Count == 0 || _settings.GpuMode == GpuDisplayMode.Hidden)
                return new List<GpuMetric>();
            if (_settings.GpuMode == GpuDisplayMode.ShowAll)
                return all;
            if (_settings.GpuMode == GpuDisplayMode.DiscreteOnly)
                return all.Where(g => g.IsDiscrete).ToList();
            var discrete = all.Where(g => g.IsDiscrete).ToList();
            return discrete.Count > 0 ? discrete : all.Take(1).ToList();
        }

        private static string GetThermalStatus(double tempC)
        {
            if (tempC >= 85) return "Critical";
            if (tempC >= 70) return "Warm";
            if (tempC >= 50) return "Moderate";
            return "Cool";
        }

        private void SwitchTab(string tab, string title)
        {
            MonitorPanel.Visibility = tab == "monitor" ? Visibility.Visible : Visibility.Collapsed;
            SensorsPanel.Visibility = tab == "sensors" ? Visibility.Visible : Visibility.Collapsed;
            OverlayPanel.Visibility = tab == "overlay" ? Visibility.Visible : Visibility.Collapsed;
            SysInfoPanel.Visibility = tab == "sysinfo" ? Visibility.Visible : Visibility.Collapsed;
            SettingsPanel.Visibility = tab == "settings" ? Visibility.Visible : Visibility.Collapsed;
            HeaderTitleText.Text = title;

            Brush activeBg = new SolidColorBrush((Color)ColorConverter.ConvertFromString("#1D3554"));
            Brush mutedFg = new SolidColorBrush((Color)ColorConverter.ConvertFromString("#9FB2C8"));

            NavMonitorBtn.Background = tab == "monitor" ? activeBg : Brushes.Transparent;
            NavMonitorBtn.Foreground = tab == "monitor" ? Brushes.White : mutedFg;
            NavSensorsBtn.Background = tab == "sensors" ? activeBg : Brushes.Transparent;
            NavSensorsBtn.Foreground = tab == "sensors" ? Brushes.White : mutedFg;
            NavOverlayBtn.Background = tab == "overlay" ? activeBg : Brushes.Transparent;
            NavOverlayBtn.Foreground = tab == "overlay" ? Brushes.White : mutedFg;
            NavSysInfoBtn.Background = tab == "sysinfo" ? activeBg : Brushes.Transparent;
            NavSysInfoBtn.Foreground = tab == "sysinfo" ? Brushes.White : mutedFg;
            NavSettingsBtn.Background = tab == "settings" ? activeBg : Brushes.Transparent;
            NavSettingsBtn.Foreground = tab == "settings" ? Brushes.White : mutedFg;
        }

        private static void SetSegmentActive(Button btn, bool active)
        {
            if (btn == null) return;
            btn.Background = active ? Brushes.White : Brushes.Transparent;
            btn.Foreground = new SolidColorBrush((Color)ColorConverter.ConvertFromString(active ? "#0E1D30" : "#5B6B7F"));
        }

        private void CommitSettings()
        {
            if (_settings == null || _onSettingsChanged == null) return;
            if (_settings.OverlayVisible) _overlay.Show();
            else _overlay.Hide();
            SyncSettingsUi();
            if (_lastSnapshot != null) UpdateSnapshot(_lastSnapshot);
            _onSettingsChanged(_settings);
        }

        private void SettingsControl_Changed(object sender, RoutedEventArgs e)
        {
            if (_loadingSettingsUi || _settings == null || _onSettingsChanged == null) return;

            _settings.OverlayClickThrough = ClickThroughBox.IsChecked == true;
            _settings.OverlayAutoColor = AutoColorBox.IsChecked == true;
            _settings.OverlayAlwaysOnTop = AlwaysOnTopBox.IsChecked == true;
            _settings.MinimizeToTray = MinimizeToTrayBox.IsChecked == true;
            _settings.OverlayShowCpuTemp = OvCpuTempBox.IsChecked == true;
            _settings.OverlayShowCpuUsage = OvCpuUsageBox.IsChecked == true;
            _settings.OverlayShowCpuClock = OvCpuClockBox.IsChecked == true;
            _settings.OverlayShowCpuPower = OvCpuPowerBox.IsChecked == true;
            _settings.OverlayShowGpuTemp = OvGpuTempBox.IsChecked == true;
            _settings.OverlayShowGpuUsage = OvGpuUsageBox.IsChecked == true;
            _settings.OverlayShowRam = OvRamBox.IsChecked == true;
            _settings.OverlayShowBattery = OvBatteryBox.IsChecked == true;
            _settings.ShowFpsInOverlay = OvFpsBox.IsChecked == true;

            CommitSettings();
        }

        private void OpacitySlider_ValueChanged(object sender, RoutedPropertyChangedEventArgs<double> e)
        {
            if (_loadingSettingsUi || OpacityPctText == null || _settings == null || _onSettingsChanged == null) return;
            _settings.OverlayOpacity = Math.Round(e.NewValue, 2);
            OpacityPctText.Text = $"{Math.Round(_settings.OverlayOpacity * 100):0}%";
            if (_lastSnapshot != null) UpdateOverlayPreview(_lastSnapshot);
            _onSettingsChanged(_settings);
        }

        private void CustomColorBox_TextChanged(object sender, TextChangedEventArgs e)
        {
            if (_loadingSettingsUi || _settings == null || _onSettingsChanged == null) return;
            string hex = CustomColorBox.Text.Trim();
            if (hex.Length == 7 && hex.StartsWith("#"))
            {
                _settings.OverlayTextColorHex = hex;
                if (_lastSnapshot != null) UpdateOverlayPreview(_lastSnapshot);
                _onSettingsChanged(_settings);
            }
        }

        private void ExportCsv_Click(object sender, RoutedEventArgs e)
        {
            if (_history.Count == 0) return;
            SaveFileDialog dlg = new SaveFileDialog
            {
                Title = "Export CorePulse Telemetry Log",
                Filter = "CSV files (*.csv)|*.csv",
                FileName = $"corepulse-telemetry-{DateTime.Now:yyyyMMdd-HHmm}.csv"
            };
            if (dlg.ShowDialog() == true)
            {
                StringBuilder sb = new StringBuilder();
                sb.AppendLine("Timestamp,CPU Temp (C),CPU Load (%),CPU Power (W),GPU Temp (C)");
                foreach (HistoryPoint p in _history)
                {
                    sb.AppendLine($"{p.Timestamp:O},{p.CpuTempC:0.0},{p.CpuLoadPct:0.0},{p.CpuPowerW:0.0},{(p.GpuTempC.HasValue ? p.GpuTempC.Value.ToString("0.0") : "")}");
                }
                File.WriteAllText(dlg.FileName, sb.ToString(), Encoding.UTF8);
            }
        }

        private void Swatch_Click(object sender, RoutedEventArgs e)
        {
            Button btn = sender as Button;
            _settings.OverlayAutoColor = false;
            _settings.OverlayTextColorHex = btn != null ? Convert.ToString(btn.Tag) : "#E2E8F0";
            CommitSettings();
        }

        private void PresetMinimal_Click(object sender, RoutedEventArgs e)
        {
            _settings.OverlayShowCpuTemp = true;
            _settings.OverlayShowCpuUsage = true;
            _settings.OverlayShowCpuClock = false;
            _settings.OverlayShowCpuPower = false;
            _settings.OverlayShowGpuTemp = true;
            _settings.OverlayShowGpuUsage = false;
            _settings.OverlayShowRam = false;
            _settings.OverlayShowBattery = false;
            _settings.ShowFpsInOverlay = false;
            CommitSettings();
        }

        private void PresetAll_Click(object sender, RoutedEventArgs e)
        {
            _settings.OverlayShowCpuTemp = true;
            _settings.OverlayShowCpuUsage = true;
            _settings.OverlayShowCpuClock = true;
            _settings.OverlayShowCpuPower = true;
            _settings.OverlayShowGpuTemp = true;
            _settings.OverlayShowGpuUsage = true;
            _settings.OverlayShowRam = true;
            _settings.OverlayShowBattery = true;
            _settings.ShowFpsInOverlay = true;
            CommitSettings();
        }

        private void ResetOverlayPos_Click(object sender, RoutedEventArgs e)
        {
            _settings.OverlayLeft = 28;
            _settings.OverlayTop = 28;
            _overlay.Left = 28;
            _overlay.Top = 28;
            CommitSettings();
        }

        private void GpuModeCombo_SelectionChanged(object sender, SelectionChangedEventArgs e)
        {
            if (_loadingSettingsUi || _settings == null || _onSettingsChanged == null) return;
            ComboBoxItem item = GpuModeCombo.SelectedItem as ComboBoxItem;
            if (item == null) return;
            GpuDisplayMode parsed;
            if (Enum.TryParse(Convert.ToString(item.Tag), out parsed))
            {
                _settings.GpuMode = parsed;
                CommitSettings();
            }
        }

        private void ResetDefaults_Click(object sender, RoutedEventArgs e)
        {
            _settings = new AppSettings();
            _overlay.Left = _settings.OverlayLeft;
            _overlay.Top = _settings.OverlayTop;
            CommitSettings();
        }

        private void TelemetryCanvas_SizeChanged(object sender, SizeChangedEventArgs e) => RenderHistoryChart();
        private void ChartCpuTemp_Click(object sender, RoutedEventArgs e) { _chartMetric = "cpuTemp"; RenderHistoryChart(); }
        private void ChartCpuLoad_Click(object sender, RoutedEventArgs e) { _chartMetric = "cpuLoad"; RenderHistoryChart(); }
        private void ChartPower_Click(object sender, RoutedEventArgs e) { _chartMetric = "cpuPower"; RenderHistoryChart(); }
        private void ChartGpuTemp_Click(object sender, RoutedEventArgs e) { _chartMetric = "gpuTemp"; RenderHistoryChart(); }

        private void SetStackedLayout_Click(object sender, RoutedEventArgs e) { _settings.OverlayLayout = OverlayLayoutMode.Stacked; CommitSettings(); }
        private void SetBarLayout_Click(object sender, RoutedEventArgs e) { _settings.OverlayLayout = OverlayLayoutMode.SingleLineBar; CommitSettings(); }
        private void SetCelsius_Click(object sender, RoutedEventArgs e) { _settings.Unit = TemperatureUnit.Celsius; CommitSettings(); }
        private void SetFahrenheit_Click(object sender, RoutedEventArgs e) { _settings.Unit = TemperatureUnit.Fahrenheit; CommitSettings(); }
        private void SetPoll500_Click(object sender, RoutedEventArgs e) { _settings.PollingIntervalMs = 500; CommitSettings(); }
        private void SetPoll1000_Click(object sender, RoutedEventArgs e) { _settings.PollingIntervalMs = 1000; CommitSettings(); }
        private void SetPoll2000_Click(object sender, RoutedEventArgs e) { _settings.PollingIntervalMs = 2000; CommitSettings(); }

        private void FilterAll_Click(object sender, RoutedEventArgs e) { _coreFilter = "all"; if (_lastSnapshot != null) UpdateSnapshot(_lastSnapshot); }
        private void FilterP_Click(object sender, RoutedEventArgs e) { _coreFilter = "p"; if (_lastSnapshot != null) UpdateSnapshot(_lastSnapshot); }
        private void FilterE_Click(object sender, RoutedEventArgs e) { _coreFilter = "e"; if (_lastSnapshot != null) UpdateSnapshot(_lastSnapshot); }

        private void TitleBar_MouseLeftButtonDown(object sender, MouseButtonEventArgs e)
        {
            if (e.LeftButton == MouseButtonState.Pressed && e.ClickCount == 1)
            {
                try { DragMove(); } catch { }
            }
        }

        private void Minimize_Click(object sender, RoutedEventArgs e) => WindowState = WindowState.Minimized;
        private void ToggleOverlay_Click(object sender, RoutedEventArgs e) { _settings.OverlayVisible = !_settings.OverlayVisible; CommitSettings(); }
        private void Close_Click(object sender, RoutedEventArgs e) { if (_settings.MinimizeToTray) Hide(); else _onExitRequested(); }
        private void CopyDebug_Click(object sender, RoutedEventArgs e) { if (_lastSnapshot != null && !string.IsNullOrEmpty(_lastSnapshot.SensorDebugReport)) Clipboard.SetText(_lastSnapshot.SensorDebugReport); }

        private void CopySpecs_Click(object sender, RoutedEventArgs e)
        {
            if (_sysInfoMap.Count == 0) return;
            StringBuilder sb = new StringBuilder();
            foreach (var kv in _sysInfoMap)
                sb.AppendLine($"{kv.Key,-22}: {kv.Value}");
            Clipboard.SetText(sb.ToString());
        }

        private void ResetStats_Click(object sender, RoutedEventArgs e)
        {
            _history.Clear();
            _monitor.ResetStatistics();
        }

        private void Elevate_Click(object sender, RoutedEventArgs e) => App.RestartAsAdministrator();

        private void InstallPawnIo_Click(object sender, RoutedEventArgs e)
        {
            const string releasesUrl = "https://github.com/namazso/PawnIO.Setup/releases";
            string localSetup = System.IO.Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "PawnIO_setup.exe");

            try
            {
                if (File.Exists(localSetup))
                {
                    Process.Start(new ProcessStartInfo { FileName = localSetup, UseShellExecute = true, Verb = "runas" });
                }
                else
                {
                    Process.Start(new ProcessStartInfo { FileName = releasesUrl, UseShellExecute = true });
                }
            }
            catch (Exception ex)
            {
                MessageBox.Show(
                    "Could not start PawnIO setup: " + ex.Message + "\\n\\nDownload from: " + releasesUrl,
                    "PawnIO Setup",
                    MessageBoxButton.OK,
                    MessageBoxImage.Information);
            }
        }

        private void ShowMonitorTab_Click(object sender, RoutedEventArgs e) => SwitchTab("monitor", "Monitor");
        private void ShowSensorsTab_Click(object sender, RoutedEventArgs e) => SwitchTab("sensors", "Sensors & Log");
        private void ShowOverlayTab_Click(object sender, RoutedEventArgs e) => SwitchTab("overlay", "Overlay");
        private void ShowSysInfoTab_Click(object sender, RoutedEventArgs e) => SwitchTab("sysinfo", "System Info");
        private void ShowSettingsTab_Click(object sender, RoutedEventArgs e) => SwitchTab("settings", "Settings");
    }
}`,
  },
  {
    path: 'Views/OverlayWindow.xaml',
    folder: 'Views',
    name: 'OverlayWindow.xaml',
    language: 'xml',
    description: 'Frameless transparent WPF desktop overlay matching the CorePulse card style with crisp labels and dynamic separators.',
    content: `<Window x:Class="CorePulse.Views.OverlayWindow"
        xmlns="http://schemas.microsoft.com/winfx/2006/xaml/presentation"
        xmlns:x="http://schemas.microsoft.com/winfx/2006/xaml"
        WindowStyle="None"
        Icon="/CorePulse;component/Assets/CorePulse.ico"
        AllowsTransparency="True"
        Background="Transparent"
        Topmost="True"
        ShowInTaskbar="False"
        SizeToContent="WidthAndHeight"
        MouseLeftButtonDown="Overlay_MouseLeftButtonDown">

    <Border x:Name="OverlayRoot" CornerRadius="8" Background="#CC0E1D30" Padding="14,10" BorderBrush="#33FFFFFF" BorderThickness="1">
        <StackPanel x:Name="MetricsPanel" Orientation="Vertical"/>
    </Border>
</Window>`,
  },
  {
    path: 'Views/OverlayWindow.xaml.cs',
    folder: 'Views',
    name: 'OverlayWindow.xaml.cs',
    language: 'csharp',
    description: 'Applies Win32 WS_EX_TRANSPARENT click-through lock, persists coordinates, caches latest snapshot for instant toggle updates.',
    content: `using System;
using System.Collections.Generic;
using System.Linq;
using System.Runtime.InteropServices;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Input;
using System.Windows.Interop;
using System.Windows.Media;
using CorePulse.Helpers;
using CorePulse.Models;

namespace CorePulse.Views
{
    public partial class OverlayWindow : Window
    {
        private const int GWL_EXSTYLE = -20;
        private const int WS_EX_TRANSPARENT = 0x00000020;

        [DllImport("user32.dll")]
        private static extern int GetWindowLong(IntPtr hwnd, int index);

        [DllImport("user32.dll")]
        private static extern int SetWindowLong(IntPtr hwnd, int index, int newStyle);

        private AppSettings _settings;
        private HardwareSnapshot _lastSnapshot;
        private readonly Action<AppSettings> _onSettingsChanged;

        public OverlayWindow(AppSettings settings, Action<AppSettings> onSettingsChanged)
        {
            InitializeComponent();
            _settings = settings;
            _onSettingsChanged = onSettingsChanged;
            Left = settings.OverlayLeft;
            Top = settings.OverlayTop;
            SourceInitialized += (s, e) => ApplyClickThrough(settings.OverlayClickThrough);
            ApplySettings(settings);
        }

        public void ApplySettings(AppSettings settings)
        {
            _settings = settings;
            Topmost = settings.OverlayAlwaysOnTop;
            MetricsPanel.Orientation = settings.OverlayLayout == OverlayLayoutMode.SingleLineBar
                ? Orientation.Horizontal
                : Orientation.Vertical;

            byte alpha = (byte)(Math.Max(0.15, Math.Min(1.0, settings.OverlayOpacity)) * 255);
            OverlayRoot.Background = new SolidColorBrush(Color.FromArgb(alpha, 14, 29, 48));

            ApplyClickThrough(settings.OverlayClickThrough);
            if (_lastSnapshot != null)
            {
                UpdateSnapshot(_lastSnapshot);
            }
        }

        private void ApplyClickThrough(bool enabled)
        {
            IntPtr hwnd = new WindowInteropHelper(this).Handle;
            if (hwnd == IntPtr.Zero) return;

            int style = GetWindowLong(hwnd, GWL_EXSTYLE);
            if (enabled) SetWindowLong(hwnd, GWL_EXSTYLE, style | WS_EX_TRANSPARENT);
            else SetWindowLong(hwnd, GWL_EXSTYLE, style & ~WS_EX_TRANSPARENT);
        }

        public void UpdateSnapshot(HardwareSnapshot snap)
        {
            if (snap == null) return;
            _lastSnapshot = snap;

            bool isBar = _settings.OverlayLayout == OverlayLayoutMode.SingleLineBar;
            MetricsPanel.Orientation = isBar ? Orientation.Horizontal : Orientation.Vertical;
            MetricsPanel.Children.Clear();

            double tjMax = snap.TjMaxC ?? 100.0;
            var items = new List<Tuple<string, string, SolidColorBrush>>();

            var cpuParts = new List<string>();
            if (_settings.OverlayShowCpuTemp && snap.CpuPackageTempC.HasValue)
                cpuParts.Add(ThermalColorHelper.FormatTemp(snap.CpuPackageTempC.Value, _settings.Unit));
            if (_settings.OverlayShowCpuUsage && snap.CpuLoadPct.HasValue)
                cpuParts.Add($"{snap.CpuLoadPct.Value:0}%");
            if (_settings.OverlayShowCpuClock && snap.CpuClockGhz.HasValue)
                cpuParts.Add($"{snap.CpuClockGhz.Value:0.0}G");
            if (_settings.OverlayShowCpuPower && snap.CpuPowerW.HasValue)
                cpuParts.Add($"{snap.CpuPowerW.Value:0}W");
            if (cpuParts.Count > 0)
            {
                items.Add(Tuple.Create("CPU", string.Join(" · ", cpuParts),
                    ThermalColorHelper.GetOverlayBrush(snap.CpuPackageTempC ?? 0, tjMax, _settings.OverlayAutoColor, _settings.OverlayTextColorHex)));
            }

            GpuMetric gpu = null;
            if (_settings.GpuMode != GpuDisplayMode.Hidden && snap.Gpus.Count > 0)
            {
                gpu = _settings.GpuMode == GpuDisplayMode.DiscreteOnly
                    ? snap.Gpus.FirstOrDefault(g => g.IsDiscrete)
                    : (snap.Gpus.FirstOrDefault(g => g.IsDiscrete) ?? snap.Gpus[0]);
            }

            var gpuParts = new List<string>();
            if (gpu != null)
            {
                if (_settings.OverlayShowGpuTemp && gpu.TemperatureC.HasValue)
                    gpuParts.Add(ThermalColorHelper.FormatTemp(gpu.TemperatureC.Value, _settings.Unit));
                if (_settings.OverlayShowGpuUsage && gpu.LoadPct.HasValue)
                    gpuParts.Add($"{gpu.LoadPct.Value:0}%");
                if (gpuParts.Count > 0)
                {
                    items.Add(Tuple.Create(gpu.IsDiscrete ? "GPU" : "iGPU", string.Join(" · ", gpuParts),
                        ThermalColorHelper.GetOverlayBrush(gpu.TemperatureC ?? 0, 95, _settings.OverlayAutoColor, _settings.OverlayTextColorHex)));
                }
            }

            if (_settings.OverlayShowRam && snap.MemoryLoadPct.HasValue)
                items.Add(Tuple.Create("RAM", $"{snap.MemoryLoadPct.Value:0}%", Brushes.White));
            if (_settings.OverlayShowBattery && snap.Battery != null && snap.Battery.IsPresent)
                items.Add(Tuple.Create("BAT", $"{snap.Battery.Percent}%", new SolidColorBrush((Color)ColorConverter.ConvertFromString("#34D399"))));
            if (_settings.ShowFpsInOverlay && snap.Fps.HasValue)
                items.Add(Tuple.Create("FPS", $"{snap.Fps.Value}", new SolidColorBrush((Color)ColorConverter.ConvertFromString("#34D399"))));

            if (items.Count == 0)
            {
                MetricsPanel.Children.Add(new TextBlock
                {
                    Text = "CorePulse — no metrics selected", FontFamily = new FontFamily("Consolas"),
                    FontSize = 11.5, Foreground = Brushes.SlateGray
                });
                return;
            }

            for (int i = 0; i < items.Count; i++)
            {
                if (isBar && i > 0)
                {
                    MetricsPanel.Children.Add(new TextBlock
                    {
                        Text = "|", FontFamily = new FontFamily("Consolas"), FontSize = 12,
                        Foreground = new SolidColorBrush((Color)ColorConverter.ConvertFromString("#475569")),
                        Margin = new Thickness(10, 0, 10, 0)
                    });
                }

                StackPanel row = new StackPanel
                {
                    Orientation = Orientation.Horizontal,
                    Margin = isBar ? new Thickness(0) : new Thickness(0, i == 0 ? 0 : 4, 0, 0)
                };
                row.Children.Add(new TextBlock
                {
                    Text = items[i].Item1, Width = isBar ? double.NaN : 42,
                    FontFamily = new FontFamily("Consolas"), FontSize = 12, FontWeight = FontWeights.SemiBold,
                    Foreground = new SolidColorBrush((Color)ColorConverter.ConvertFromString("#94A3B8")),
                    Margin = new Thickness(0, 0, isBar ? 6 : 12, 0)
                });
                row.Children.Add(new TextBlock
                {
                    Text = items[i].Item2, FontFamily = new FontFamily("Consolas"), FontSize = 12,
                    FontWeight = FontWeights.Bold, Foreground = items[i].Item3
                });
                MetricsPanel.Children.Add(row);
            }
        }

        private void Overlay_MouseLeftButtonDown(object sender, MouseButtonEventArgs e)
        {
            if (_settings.OverlayClickThrough || e.LeftButton != MouseButtonState.Pressed) return;
            try
            {
                DragMove();
            }
            catch
            {
                return;
            }
            _settings.OverlayLeft = Left;
            _settings.OverlayTop = Top;
            _onSettingsChanged(_settings);
        }
    }
}`,
  },
  {
    path: 'README.md',
    folder: 'Root',
    name: 'README.md',
    language: 'markdown',
    description: 'Build, PawnIO driver, and Windows 7-11 deployment guide.',
    content: `<p align="center">
  <img src="Assets/CorePulse.png" width="96" alt="CorePulse Logo" />
</p>

# CorePulse — .NET Framework 4.7.2 Hardware Monitor

A modern, workstation-grade Windows hardware monitor built with **WPF** targeting **x64 .NET Framework 4.7.2** and **LibreHardwareMonitorLib 0.9.6** (PawnIO driver backend).

## Key Features

- **Workstation Dashboard (1180×800)**: Deep-navy sidebar navigation rail, 4-column hero KPI strip, live rolling history graph (CPU Temp / Load / Power / GPU Temp), per-core thermals grid with hybrid P/E filtering, and balanced GPU/RAM/Battery/FPS subsystem cards
- **Sensors & Log Tab**: All live sensor channels with session Min/Max/Avg and one-click **Export CSV**
- **Overlay Designer**: Live preview, Stacked / Single-Line Bar modes, metric toggle pills, opacity slider, color swatches, and Win32 \`WS_EX_TRANSPARENT\` click-through lock
- **System Info & Settings**: Asynchronous WMI/Registry hardware inventory, °C/°F unit switch, polling speed, GPU visibility, tray minimization, and portable \`settings.json\`

## Key Technical Details

- **Target Framework**: \`net472\` (Windows 7 SP1 through Windows 11)
- **Architecture**: Explicit \`x64\` with \`Prefer32Bit=false\` (required by PawnIO backend in LibreHardwareMonitorLib 0.9.6)
- **Language Version**: C# 7.3 for broad Visual Studio / MSBuild compatibility
- **Elevation UX**: Defaults to \`asInvoker\` in \`app.manifest\` and displays an in-app warning banner with a one-click **Restart as Administrator** button when low-level MSR sensors are restricted
- **Game FPS Reading**: Read-only memory-mapped reader for \`RTSSSharedMemoryV2\` (zero DLL injection, anti-cheat friendly)

## Build & Portable Folder (Windows 11)

\`\`\`powershell
dotnet restore
dotnet build -c Release -p:Platform=x64
\`\`\`

Your complete portable build will be inside:
\`\`\`
bin\\x64\\Release\\net472\\
\`\`\`

Copy that entire folder anywhere (for example \`C:\\Tools\\CorePulse\\\`) and run \`CorePulse.exe\`.
Settings are stored portably as \`settings.json\` right beside \`CorePulse.exe\` (nothing is written to \`%AppData%\`).

## GPU Support Matrix (Without PawnIO)

- **NVIDIA GPUs**: \`NativeNvmlService.cs\` reads \`nvml.dll\` (installed automatically with NVIDIA drivers) for temp, exact wattage, usage %, clock MHz, and VRAM with zero Admin rights.
- **AMD GPUs**: \`LibreHardwareMonitorLib 0.9.6\` uses AMD's official \`atiadlxx.dll\` (ADL) when Adrenalin drivers are installed. If missing, \`NativeGpuFallbackService.cs\` uses WMI + Windows GPU Engine PDH counters for GPU name and live 3D usage %.
- **Intel iGPUs (UHD / Iris / Arc integrated)**: \`NativeGpuFallbackService.cs\` reads GPU name and live 3D usage % via WMI + Windows GPU Engine PDH counters with zero Admin/PawnIO. Because integrated graphics share the CPU die and power rail, iGPU temp and wattage come from CPU MSRs (requires PawnIO + Admin).

## Optional Portable PawnIO Drop-In

Download \`PawnIO_setup.exe\` once from **https://github.com/namazso/PawnIO.Setup/releases** and place it in the same folder right next to \`CorePulse.exe\`. When PawnIO is missing on a Windows 11 PC, clicking **Install PawnIO** inside CorePulse launches your local \`PawnIO_setup.exe\` directly (otherwise it opens the official GitHub releases page).

## Code Signing Policy

Windows release builds are currently unsigned while applying for free open-source code signing through **SignPath Foundation**. If Windows SmartScreen displays "Windows protected your PC" on first launch of a downloaded zip, click **More info → Run anyway** (or build from source using \`dotnet build -c Release -p:Platform=x64\`).
`,
  },
];
